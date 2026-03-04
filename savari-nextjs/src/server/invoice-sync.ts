import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { invoiceItems, invoices } from "~/db/schema/invoice-schema";
import { jobs } from "~/db/schema/jobs-schema";
import { withFailSafeObject } from "~/lib/utils/security-helpers";
import { fromCents, toCents } from "~/lib/utils/financial";

// Proper invoice number generator for multi-operator support
async function generateInvoiceNumber(operatorId: string): Promise<string> {
    const MAX_RETRY_ATTEMPTS = 5;
    let attempt = 0;

    while (attempt < MAX_RETRY_ATTEMPTS) {
        try {
            // Get ALL invoices for this operator to find the highest invoice number
            const allInvoices = await db
                .select({ invoiceNumber: invoices.invoiceNumber })
                .from(invoices)
                .where(
                    and(
                        eq(invoices.operatorId, operatorId),
                        isNull(invoices.deletedAt)
                    )
                );

            let highestNumber = 0;

            // Scan all invoice numbers to find the highest valid number
            allInvoices.forEach(invoice => {
                if (invoice.invoiceNumber) {
                    const match = invoice.invoiceNumber.match(/INV-(\d+)/);
                    if (match && match[1]) {
                        const num = parseInt(match[1], 10);
                        if (!isNaN(num) && num > highestNumber) {
                            highestNumber = num;
                        }
                    }
                }
            });

            // Next number is highest + 1
            const nextNumber = highestNumber + 1;
            const newInvoiceNumber = `INV-${nextNumber}`;

            // Double-check uniqueness
            const existingInvoice = await db
                .select({ id: invoices.id })
                .from(invoices)
                .where(
                    and(
                        eq(invoices.operatorId, operatorId),
                        eq(invoices.invoiceNumber, newInvoiceNumber),
                        isNull(invoices.deletedAt)
                    )
                )
                .limit(1);

            if (existingInvoice.length > 0) {
                throw new Error(`Duplicate invoice number detected: ${newInvoiceNumber}`);
            }

            return newInvoiceNumber;
        } catch (error) {
            attempt++;

            // If it's a duplicate error and we haven't exceeded max attempts, retry
            if (error instanceof Error && error.message.includes('Duplicate invoice number') && attempt < MAX_RETRY_ATTEMPTS) {
                // Small delay before retry to reduce contention
                await new Promise(resolve => setTimeout(resolve, 10 * attempt));
                continue;
            }

            // Re-throw other errors or if max attempts exceeded
            throw error;
        }
    }

    throw new Error(`Failed to generate unique invoice number after ${MAX_RETRY_ATTEMPTS} attempts`);
}

export interface InvoiceSyncStatus {
    inSync: boolean;
    totalDifference: number;
    bookingTotal: number;
    invoiceTotal: number;
    activeInvoiceCount: number;
    canVoidAndRecreate: boolean;
    requiresAdditionalInvoice: boolean;
    hasBeenSent: boolean;
    hasBeenPaid: boolean;
}

/**
 * Check if booking total is in sync with invoice amounts
 * Compares current booking total (from form or database) with sum of active invoices
 */
export async function checkBookingInvoiceSync(
    jobId: number,
    currentTotal?: number
): Promise<InvoiceSyncStatus> {
    const result = await withFailSafeObject(async (operatorId) => {
        // Fetch booking total from database if currentTotal not provided
        let bookingTotal: number = currentTotal || 0;

        if (currentTotal === undefined) {
            const jobResult = await db
                .select({ totalPrice: jobs.totalPrice })
                .from(jobs)
                .where(
                    and(
                        eq(jobs.id, jobId),
                        eq(jobs.operatorId, operatorId)
                    )
                )
                .limit(1);

            if (jobResult.length === 0) {
                throw new Error(`Job not found: ${jobId}`);
            }

            const dbBookingTotal = jobResult[0]?.totalPrice || 0;
            // Convert from pence to pounds to match invoice total format
            bookingTotal = fromCents(dbBookingTotal);
        }

        // Get all active invoices for this job (excluding voided invoices)
        // Use DISTINCT to avoid duplicates when invoice has multiple items
        const activeInvoiceResult = await db
            .selectDistinct({
                id: invoices.id,
                totalAmount: invoices.totalAmount,
                sentAt: invoices.sentAt,
                status: invoices.status,
                invoiceNumber: invoices.invoiceNumber,
                paidAmount: invoices.paidAmount,
            })
            .from(invoices)
            .innerJoin(invoiceItems, eq(invoiceItems.invoiceId, invoices.id))
            .where(
                and(
                    eq(invoiceItems.jobId, jobId),
                    eq(invoices.operatorId, operatorId),
                    sql`${invoices.deletedAt} IS NULL`,
                    sql`LOWER(${invoices.status}) != 'voided'`
                )
            );

        if (activeInvoiceResult.length === 0) {
            // No active invoice found - considering in sync
            return {
                inSync: true,
                totalDifference: 0,
                bookingTotal,
                invoiceTotal: 0,
                activeInvoiceCount: 0,
                canVoidAndRecreate: true,
                requiresAdditionalInvoice: false,
                hasBeenSent: false,
                hasBeenPaid: false,
            };
        }

        // Calculate total from all active invoices (convert from pence to pounds)
        const invoiceTotal = activeInvoiceResult.reduce((sum, invoice) => {
            return sum + (invoice.totalAmount || 0);
        }, 0) / 100; // Convert from pence to pounds

        const totalDifference = Math.abs(bookingTotal - invoiceTotal);
        // Use more generous tolerance for currency comparison (1 penny)
        const inSync = totalDifference < 0.01;

        // Debug logging for sync calculation
        console.log('🔍 Invoice Sync Debug:', {
            jobId,
            bookingTotal: Number(bookingTotal).toFixed(2),
            invoiceTotal: Number(invoiceTotal).toFixed(2),
            totalDifference: Number(totalDifference).toFixed(4),
            inSync,
            currentTotal: currentTotal ? Number(currentTotal).toFixed(2) : 'undefined'
        });

        // Check if any invoice has been sent OR paid
        const hasBeenSent = activeInvoiceResult.some(invoice => !!invoice.sentAt);
        const hasBeenPaid = activeInvoiceResult.some(invoice => {
            const totalAmount = (invoice.totalAmount || 0) / 100; // Convert to pounds
            const paidAmount = (invoice.paidAmount || 0) / 100; // Convert to pounds
            return paidAmount > 0; // Any payment made
        });

        // Can void and recreate only if:
        // 1. Only one active invoice exists 
        // 2. The invoice has NOT been sent
        // 3. The invoice has NOT been paid
        const activeInvoice = activeInvoiceResult[0];
        const canVoidAndRecreate = activeInvoiceResult.length === 1 && !hasBeenSent && !hasBeenPaid;

        // Requires additional invoice if:
        // 1. Invoice has been sent OR paid (can't void either case)
        // 2. Booking total is greater than invoice total
        const requiresAdditionalInvoice = (hasBeenSent || hasBeenPaid) && bookingTotal > invoiceTotal;

        const syncResult: InvoiceSyncStatus = {
            inSync,
            totalDifference,
            bookingTotal,
            invoiceTotal, // Remove the incorrect * 100 multiplication - already converted properly above
            activeInvoiceCount: activeInvoiceResult.length,
            canVoidAndRecreate,
            requiresAdditionalInvoice,
            hasBeenSent,
            hasBeenPaid, // Add paid status
        };

        return syncResult;
    });

    // Provide fallback if withFailSafeObject returns null
    return result || {
        inSync: true,
        totalDifference: 0,
        bookingTotal: currentTotal || 0,
        invoiceTotal: 0,
        activeInvoiceCount: 0,
        canVoidAndRecreate: false,
        requiresAdditionalInvoice: false,
        hasBeenSent: false,
        hasBeenPaid: false,
    };
}

/**
 * Void an invoice and create a new one with updated pricing
 */
export async function voidAndRecreateInvoice(jobId: number, oldInvoiceId: number): Promise<{ success: boolean; newInvoiceId?: number; error?: string }> {
    const result = await withFailSafeObject(async (operatorId: string) => {
        // First, verify the old invoice can be voided
        const oldInvoiceResult = await db
            .select({
                status: invoices.status,
                paidAmount: invoices.paidAmount,
                customerId: invoices.customerId,
            })
            .from(invoices)
            .where(and(eq(invoices.id, oldInvoiceId), eq(invoices.operatorId, operatorId)))
            .limit(1);

        if (!oldInvoiceResult.length) {
            return { success: false, error: "Invoice not found" };
        }

        const oldInvoiceData = oldInvoiceResult[0];
        if (!oldInvoiceData) {
            return { success: false, error: "Invoice not found" };
        }

        const { status, paidAmount, customerId } = oldInvoiceData;

        if (paidAmount > 0) {
            return { success: false, error: "Cannot void invoice with payments. Use additional invoice instead." };
        }

        if (status === "Voided") {
            return { success: false, error: "Invoice is already voided" };
        }

        // Get the current job details
        const jobResult = await db
            .select({
                totalPrice: jobs.totalPrice,
                customerId: jobs.customerId,
            })
            .from(jobs)
            .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
            .limit(1);

        if (!jobResult.length) {
            return { success: false, error: "Job not found" };
        }

        const jobData = jobResult[0];
        if (!jobData) {
            return { success: false, error: "Job not found" };
        }

        // Void the old invoice
        await db
            .update(invoices)
            .set({
                status: "Voided",
                updatedAt: new Date(),
            })
            .where(eq(invoices.id, oldInvoiceId));

        // Generate proper invoice number with INV prefix
        const newInvoiceNumber = await generateInvoiceNumber(operatorId);

        // Create new invoice
        const [newInvoice] = await db
            .insert(invoices)
            .values({
                operatorId,
                customerId,
                invoiceNumber: newInvoiceNumber,
                invoiceDate: new Date(),
                totalAmount: jobData.totalPrice,
                dueAmount: jobData.totalPrice,
            })
            .returning({ id: invoices.id });

        if (!newInvoice) {
            return { success: false, error: "Failed to create new invoice" };
        }

        // Copy invoice items from old invoice with updated pricing
        const oldItems = await db
            .select()
            .from(invoiceItems)
            .where(eq(invoiceItems.invoiceId, oldInvoiceId));

        if (oldItems.length > 0) {
            // Update the total amount to match the new job total
            const newTotalAmount = jobData.totalPrice;
            const oldTotalAmount = oldItems.reduce((sum, item) => sum + item.totalAmount, 0);
            const adjustmentRatio = oldTotalAmount > 0 ? newTotalAmount / oldTotalAmount : 1;

            await db.insert(invoiceItems).values(
                oldItems.map(item => ({
                    invoiceId: newInvoice.id,
                    jobId: item.jobId,
                    nominalCodeId: item.nominalCodeId,
                    description: item.description,
                    quantity: item.quantity,
                    unitCost: Math.round(item.unitCost * adjustmentRatio),
                    taxAmount: Math.round(item.taxAmount * adjustmentRatio),
                    vat: item.vat,
                    vatType: item.vatType,
                    totalAmount: Math.round(item.totalAmount * adjustmentRatio),
                }))
            );
        }

        return { success: true, newInvoiceId: newInvoice.id };
    });

    return result || { success: false, error: "Operation failed" };
}

/**
 * Create an additional invoice for the difference when original invoice has payments
 */
export async function createAdditionalInvoice(jobId: number, originalInvoiceId: number): Promise<{ success: boolean; newInvoiceId?: number; error?: string }> {
    const result = await withFailSafeObject(async (operatorId: string) => {
        // Get sync status to determine difference amount
        const syncStatus = await checkBookingInvoiceSync(jobId);

        if (syncStatus.inSync) {
            return { success: false, error: "Booking and invoice are already in sync" };
        }

        if (syncStatus.bookingTotal <= syncStatus.invoiceTotal) {
            return { success: false, error: "Booking total is not greater than invoice total" };
        }

        const differenceAmount = syncStatus.bookingTotal - syncStatus.invoiceTotal;

        // Get customer ID from the job
        const jobResult = await db
            .select({ customerId: jobs.customerId })
            .from(jobs)
            .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
            .limit(1);

        if (!jobResult.length) {
            return { success: false, error: "Job not found" };
        }

        const jobData = jobResult[0];
        if (!jobData) {
            return { success: false, error: "Job not found" };
        }

        // Generate proper invoice number with INV prefix
        const newInvoiceNumber = await generateInvoiceNumber(operatorId);

        // Create additional invoice
        const [newInvoice] = await db
            .insert(invoices)
            .values({
                operatorId,
                customerId: jobData.customerId,
                invoiceNumber: newInvoiceNumber,
                invoiceDate: new Date(),
                totalAmount: toCents(differenceAmount),
                dueAmount: toCents(differenceAmount),
            })
            .returning({ id: invoices.id });

        if (!newInvoice) {
            return { success: false, error: "Failed to create additional invoice" };
        }

        // Create invoice item for the difference
        await db.insert(invoiceItems).values({
            invoiceId: newInvoice.id,
            jobId,
            description: `Additional amount for booking price change`,
            quantity: 1,
            unitCost: toCents(differenceAmount),
            totalAmount: toCents(differenceAmount),
        });

        return { success: true, newInvoiceId: newInvoice.id };
    });

    return result || { success: false, error: "Operation failed" };
} 