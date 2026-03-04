"use server";
import { and, asc, desc, eq, ilike, sql, SQL } from "drizzle-orm";
import Stripe from "stripe";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { integrationSettings } from "~/db/schema/integration-settings-schema";
import { invoices } from "~/db/schema/invoice-schema";
import { operatorSetting } from "~/db/schema/operator-settings-schema";
import { payments } from "~/db/schema/payment-schema";
import { createPaymentSchema, type CreatePaymentInput, type PaymentQueryParams } from "~/lib/types/payments";
import { decryptString } from "~/lib/utils/idHasher";
import { getInvoiceStatus } from "~/lib/utils/invoice-status";
import { logSecurityEvent, withFailSafeObject } from "~/lib/utils/security-helpers";
import { updateBookingStatusAfterPayment } from "~/server/booking-status";

// Helper function to safely decrypt Stripe keys with fallback for non-encrypted keys
function safeDecryptStripeKey(encryptedKey: string): string {
    try {
        // If the key contains a colon, it's encrypted
        if (encryptedKey.includes(':')) {
            return decryptString(encryptedKey);
        }
        // Otherwise, it's plain text (for backward compatibility)
        return encryptedKey;
    } catch (error) {
        // Fallback to original key if decryption fails
        return encryptedKey;
    }
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// Helper function to safely convert invoiceId to number
function safeInvoiceIdConversion(invoiceId: string | undefined | null): number | null {
    if (!invoiceId) return null;
    const converted = Number(invoiceId);
    return isNaN(converted) ? null : converted;
}

// CREATE payments (batch)
export async function createPayments(data: CreatePaymentInput[], operatorId: string) {
    if (!data.length) throw new Error("No payment data provided");
    if (!operatorId) throw new Error("Operator ID is required");

    // Validate each entry
    data.forEach((entry) => createPaymentSchema.parse(entry));

    // Check for voided invoices before processing any payments
    const invoiceIds = data.filter(d => d.invoiceId).map(d => d.invoiceId!);
    if (invoiceIds.length > 0) {
        const voidedInvoices = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                status: invoices.status
            })
            .from(invoices)
            .where(and(
                eq(invoices.operatorId, operatorId),
                sql`${invoices.id} = ANY(${invoiceIds})`,
                eq(invoices.status, "Voided")
            ));

        if (voidedInvoices.length > 0) {
            const voidedNumbers = voidedInvoices.map(inv => inv.invoiceNumber).join(', ');
            throw new Error(`Cannot process payment for voided invoice(s): ${voidedNumbers}. These invoices have been voided and are no longer available for payment.`);
        }
    }

    const tx = db; // Neon: no explicit transaction
    // Insert payments
    await tx.insert(payments).values(
        data.map((entry) => ({
            operatorId,
            invoiceId: entry.invoiceId ?? null,
            amount: entry.amount,
            paymentDate: entry.paymentDate,
            paymentType: entry.paymentType,
            notes: entry.notes,
            createdAt: new Date(),
            updatedAt: new Date(),
        }))
    );

    // Update affected invoices
    const affectedInvoices = Array.from(new Set(data.filter((d) => d.invoiceId).map((d) => d.invoiceId!)));

    for (const invId of affectedInvoices) {
        // Sum all payments for invoice: successful payments minus refunds
        const [paymentsRes, refundsRes] = await Promise.all([
            tx
                .select({ total: sql<number>`SUM(${payments.amount})` })
                .from(payments)
                .where(and(eq(payments.invoiceId, invId), eq(payments.status, "succeeded")))
                .limit(1),
            tx
                .select({ total: sql<number>`SUM(${payments.amount})` })
                .from(payments)
                .where(and(eq(payments.invoiceId, invId), eq(payments.status, "refund")))
                .limit(1)
        ]);

        const totalPayments = paymentsRes[0]?.total || 0;
        const totalRefunds = refundsRes[0]?.total || 0;
        const paidAmount = totalPayments - totalRefunds;

        // Fetch invoice total
        const invRes = await tx
            .select({ total: invoices.totalAmount })
            .from(invoices)
            .where(eq(invoices.id, invId))
            .limit(1);
        const totalAmount = invRes[0]?.total;
        if (totalAmount === undefined) continue;

        await tx
            .update(invoices)
            .set({
                paidAmount,
                dueAmount: totalAmount - paidAmount,
                status: getInvoiceStatus(totalAmount, paidAmount),
                updatedAt: new Date(),
            })
            .where(eq(invoices.id, invId));

        // Update booking status after manual payment
        await updateBookingStatusAfterPayment(invId, operatorId);
    }

    return { success: true };
}

// === Customer Payment Page (Public) ===
export async function getInvoicePaymentDetailsForCustomer(operatorId: string, invoiceId: number) {
    // Direct database query without security wrappers for customer payment page
    const invoice = await db
        .select({
            id: invoices.id,
            invoiceNumber: invoices.invoiceNumber,
            totalAmount: invoices.totalAmount,
            paidAmount: invoices.paidAmount,
            dueAmount: invoices.dueAmount,
            status: invoices.status,
            requiredDeposit: invoices.requiredDeposit,
            createdAt: invoices.createdAt,
            dueDate: invoices.dueDate,
        })
        .from(invoices)
        .where(and(eq(invoices.id, invoiceId), eq(invoices.operatorId, operatorId)))
        .limit(1);

    if (!invoice[0]) {
        throw new Error("Invoice not found");
    }

    // Allow fetching details for voided invoices but the UI will handle showing appropriate message
    // This ensures the customer page can display why payment is not available

    // Get operator settings
    const settings = await db
        .select({
            stripePublishableKey: integrationSettings.stripePublishableKey,
            stripeActive: integrationSettings.stripeActive,
            stripeConnected: integrationSettings.stripeConnected,
            wonderfulApiKey: integrationSettings.wonderfulApiKey,
            wonderfulActive: integrationSettings.wonderfulActive,
            wonderfulConnected: integrationSettings.wonderfulConnected,
            depositRequired: operatorSetting.depositRequired,
            depositType: operatorSetting.depositType,
            depositFixedAmount: operatorSetting.depositFixedAmount,
            depositPercentage: operatorSetting.depositPercentage,
            companyName: operatorSetting.companyName,
            logoUrl: operatorSetting.logoUrl,
            bankDetails: operatorSetting.bankDetails,
            currency: operator.currency
        })
        .from(integrationSettings)
        .leftJoin(operatorSetting, eq(integrationSettings.operatorId, operatorSetting.operatorId))
        .innerJoin(operator, eq(integrationSettings.operatorId, operator.id))
        .where(eq(integrationSettings.operatorId, operatorId))
        .limit(1);

    const settingsData = settings[0];
    if (!settingsData) {
        throw new Error("Operator settings not found");
    }

    // Decrypt the Stripe publishable key for customer payment - only if Stripe is active
    let decryptedStripeKey = null;
    if (settingsData.stripePublishableKey && settingsData.stripeActive && settingsData.stripeConnected) {
        try {
            decryptedStripeKey = safeDecryptStripeKey(settingsData.stripePublishableKey);
            // Validate that the decrypted key looks like a valid Stripe publishable key
            if (decryptedStripeKey && !decryptedStripeKey.startsWith('pk_')) {
                console.error('Invalid Stripe publishable key format:', decryptedStripeKey.substring(0, 10) + '...');
                decryptedStripeKey = null;
            }
        } catch (error) {
            console.error('Failed to decrypt Stripe publishable key:', error);
            decryptedStripeKey = null;
        }
    }

    return {
        invoice: invoice[0],
        operatorSettings: {
            ...settingsData,
            stripePublishableKey: decryptedStripeKey,
            currency: settingsData.currency || 'GBP' // Provide default currency
        },
    };
}

// === Customer Booking Invoices ===
export async function getAllBookingInvoicesForCustomer(operatorId: string, invoiceId: number) {
    // Get the invoice to find the customer
    const mainInvoice = await db
        .select({
            id: invoices.id,
            customerId: invoices.customerId,
            invoiceNumber: invoices.invoiceNumber,
            totalAmount: invoices.totalAmount,
            paidAmount: invoices.paidAmount,
            dueAmount: invoices.dueAmount,
            status: invoices.status,
        })
        .from(invoices)
        .where(and(eq(invoices.id, invoiceId), eq(invoices.operatorId, operatorId)))
        .limit(1);

    if (!mainInvoice[0]) {
        throw new Error("Invoice not found");
    }

    const customerId = mainInvoice[0].customerId;

    // Get all unpaid invoices for this customer
    const allInvoices = await db
        .select({
            id: invoices.id,
            invoiceNumber: invoices.invoiceNumber,
            totalAmount: invoices.totalAmount,
            paidAmount: invoices.paidAmount,
            dueAmount: invoices.dueAmount,
            status: invoices.status,
            createdAt: invoices.createdAt,
            dueDate: invoices.dueDate,
        })
        .from(invoices)
        .where(and(
            eq(invoices.operatorId, operatorId),
            eq(invoices.customerId, customerId),
            sql`${invoices.dueAmount} > 0`,
            sql`${invoices.status} != 'Voided'`
        ))
        .orderBy(asc(invoices.createdAt));

    const unpaidInvoices = allInvoices.filter(inv => inv.dueAmount > 0);
    const hasMultipleUnpaidInvoices = unpaidInvoices.length > 1;

    // Calculate summary
    const totalDueAmount = unpaidInvoices.reduce((sum, inv) => sum + inv.dueAmount, 0);
    const invoiceCount = unpaidInvoices.length;

    return {
        hasMultipleUnpaidInvoices,
        invoices: unpaidInvoices,
        summary: {
            invoiceCount,
            totalDueAmount
        }
    };
}





// === Stripe 3-D Secure Payment flow ===
export async function createInvoicePaymentIntent(operatorId: string, invoiceId: number, amount: number) {
    const inv = await db
        .select({
            total: invoices.totalAmount,
            due: invoices.dueAmount,
            status: invoices.status
        })
        .from(invoices)
        .where(eq(invoices.id, invoiceId))
        .limit(1);

    if (!inv.length) throw new Error("Invoice not found");
    const invoice = inv[0];
    if (!invoice) throw new Error("Invoice not found");

    // Check if invoice is voided
    if (invoice.status === "Voided") {
        throw new Error("Cannot process payment for a voided invoice. This invoice has been cancelled and is no longer available for payment.");
    }

    const due = invoice.due;
    if (due <= 0) throw new Error("Invoice already paid");

    if (amount > due) throw new Error("Payment amount cannot be greater than the due amount.");

    // Fetch operator stripe secret and currency
    const settingsArr = await db
        .select({
            secret: integrationSettings.stripeSecretKey,
            publishable: integrationSettings.stripePublishableKey,
            connected: integrationSettings.stripeConnected,
            active: integrationSettings.stripeActive,
            currency: operator.currency
        })
        .from(integrationSettings)
        .innerJoin(operator, eq(integrationSettings.operatorId, operator.id))
        .where(eq(integrationSettings.operatorId, operatorId))
        .limit(1);

    const settingsRow = settingsArr[0];

    // For basic payments, we only need the secret and publishable keys
    // Connection status is only needed for OAuth-based features
    if (!settingsRow || !settingsRow.secret || !settingsRow.publishable) {
        console.error('Stripe keys not configured:', {
            hasSettings: !!settingsRow,
            hasSecret: !!settingsRow?.secret,
            hasPublishable: !!settingsRow?.publishable,
            connected: settingsRow?.connected,
            active: settingsRow?.active
        });
        throw new Error("Stripe keys not configured for this operator. Please configure Stripe secret and publishable keys.");
    }

    // Get operator currency, default to GBP if not set
    const currency = settingsRow.currency || "gbp";

    const secretKey = safeDecryptStripeKey(settingsRow!.secret as string);
    const stripe = new Stripe(secretKey, { apiVersion: "2023-08-16" as any });

    const intent = await stripe.paymentIntents.create({
        amount: amount,
        currency: currency.toLowerCase(), // Stripe expects lowercase currency codes
        automatic_payment_methods: { enabled: true },
        metadata: { invoiceId: String(invoiceId), operatorId },
    });

    if (!intent.client_secret) {
        throw new Error("Failed to create payment intent");
    }

    // Record pending payment row
    await db.insert(payments).values({
        operatorId,
        invoiceId,
        amount: amount,
        paymentType: "Card",
        stripeIntentId: intent.id,
        status: "processing",
        paymentDate: new Date(),
    });

    return { clientSecret: intent.client_secret, publishableKey: safeDecryptStripeKey(settingsRow.publishable) };
}



export async function handleStripeWebhook(rawBody: Buffer, signature: string | undefined, webhookSecret: string) {
    try {
        if (!signature) {
            throw new Error("Missing webhook signature");
        }

        // Parse the webhook payload to extract operatorId without signature verification
        let operatorId: string | null = null;

        try {
            // Parse the raw body as JSON to extract metadata
            const payload = JSON.parse(rawBody.toString('utf8'));

            // Check if this is a payment intent event
            if (payload.type === "payment_intent.succeeded" || payload.type === "payment_intent.payment_failed") {
                const intent = payload.data?.object;
                if (intent?.metadata?.operatorId) {
                    operatorId = intent.metadata.operatorId;
                }
            }
        } catch (parseError) {
            // If JSON parsing fails, try to extract from the raw body using regex
            // This is a fallback for cases where the payload might be malformed
            const bodyString = rawBody.toString('utf8');
            const operatorIdMatch = bodyString.match(/"operatorId"\s*:\s*"([^"]+)"/);
            if (operatorIdMatch) {
                operatorId = operatorIdMatch[1] || null;
            }
        }

        if (!operatorId) {
            return { received: false, error: "Could not extract operatorId from webhook" };
        }

        // Get operator's webhook secret and Stripe configuration
        const settingsArr = await db
            .select({
                secret: integrationSettings.stripeSecretKey,
                webhookSecret: integrationSettings.stripeWebhookSecret
            })
            .from(integrationSettings)
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        const settingsRow = settingsArr[0];
        if (!settingsRow?.secret || !settingsRow?.webhookSecret) {
            return { received: false, error: "Stripe not configured for this operator" };
        }

        // Use operator's specific Stripe instance and webhook secret
        const operatorStripe = new Stripe(safeDecryptStripeKey(settingsRow.secret), { apiVersion: "2023-08-16" as any });
        const event = operatorStripe.webhooks.constructEvent(rawBody, signature, settingsRow.webhookSecret);

        if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
            const intent = event.data.object as Stripe.PaymentIntent;
            const status = intent.status === "succeeded" ? "succeeded" : "failed";

            // Check if payment is already processed
            const existingPayment = await db
                .select({ id: payments.id, status: payments.status })
                .from(payments)
                .where(eq(payments.stripeIntentId, intent.id))
                .limit(1);

            if (existingPayment.length > 0 && existingPayment[0]?.status === "succeeded") {
                // Payment already processed, skip
                return { received: true };
            }

            await db.update(payments)
                .set({
                    status,
                    amount: intent.amount // Update with actual amount from Stripe
                })
                .where(eq(payments.stripeIntentId, intent.id));

            if (status === "succeeded") {
                // Handle single invoice payment
                const invoiceId = safeInvoiceIdConversion(intent.metadata.invoiceId);
                if (!invoiceId) {
                    return { received: false, error: "Invalid invoice ID in payment metadata" };
                }

                const agg = await db.select({ paid: sql<number>`SUM(${payments.amount})` })
                    .from(payments)
                    .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "succeeded")));

                const paid = agg[0]?.paid || 0;
                const totalRow = await db.select({ total: invoices.totalAmount })
                    .from(invoices)
                    .where(eq(invoices.id, invoiceId))
                    .limit(1);

                const total = Number(totalRow[0]?.total || 0);

                await db.update(invoices)
                    .set({
                        paidAmount: paid,
                        dueAmount: total - paid,
                        status: getInvoiceStatus(total, paid)
                    })
                    .where(eq(invoices.id, invoiceId));

                // Update booking status after successful payment
                if (operatorId) {
                    await updateBookingStatusAfterPayment(invoiceId, operatorId);
                }
            }
        }

        return { received: true };
    } catch (error) {
        return { received: false, error: error instanceof Error ? error.message : "Webhook processing failed" };
    }
}

// === Operator-Specific Webhook Handler ===
export async function handleStripeWebhookWithOperatorSecret(rawBody: Buffer, signature: string) {
    try {
        // First, we need to try to verify the webhook signature to get the operatorId
        // We'll need to iterate through all operators to find the correct one
        const allOperators = await db
            .select({
                operatorId: integrationSettings.operatorId,
                secret: integrationSettings.stripeSecretKey,
                webhookSecret: integrationSettings.stripeWebhookSecret
            })
            .from(integrationSettings)
            .where(and(
                sql`${integrationSettings.stripeSecretKey} IS NOT NULL`,
                sql`${integrationSettings.stripeWebhookSecret} IS NOT NULL`
            ));

        let verifiedEvent: Stripe.Event | null = null;
        let operatorId: string | null = null;
        let settingsRow: typeof allOperators[0] | null = null;

        // Try to verify the webhook signature with each operator's webhook secret
        for (const operator of allOperators) {
            try {
                if (!operator.secret || !operator.webhookSecret) {
                    continue; // Skip operators with missing credentials
                }
                const stripe = new Stripe(safeDecryptStripeKey(operator.secret), { apiVersion: "2023-08-16" as any });
                const event = stripe.webhooks.constructEvent(rawBody, signature, operator.webhookSecret);

                // If we get here, the signature is valid
                verifiedEvent = event;
                operatorId = operator.operatorId;
                settingsRow = operator;
                break;
            } catch (error) {
                // Signature verification failed for this operator, try the next one
                continue;
            }
        }

        if (!verifiedEvent || !operatorId || !settingsRow) {
            return { received: false, error: "Invalid webhook signature" };
        }

        if (verifiedEvent.type === "payment_intent.succeeded" || verifiedEvent.type === "payment_intent.payment_failed") {
            const intent = verifiedEvent.data.object as Stripe.PaymentIntent;
            const status = intent.status === "succeeded" ? "succeeded" : "failed";

            // Check if payment is already processed
            const existingPayment = await db
                .select({ id: payments.id, status: payments.status })
                .from(payments)
                .where(eq(payments.stripeIntentId, intent.id))
                .limit(1);

            if (existingPayment.length > 0 && existingPayment[0]?.status === "succeeded") {
                // Payment already processed, skip
                return { received: true };
            }

            await db.update(payments)
                .set({
                    status,
                    amount: intent.amount // Update with actual amount from Stripe
                })
                .where(eq(payments.stripeIntentId, intent.id));

            if (status === "succeeded") {
                const invoiceId = safeInvoiceIdConversion(intent.metadata.invoiceId);
                if (!invoiceId) {
                    return { received: false, error: "Invalid invoice ID in payment metadata" };
                }

                const agg = await db.select({ paid: sql<number>`SUM(${payments.amount})` })
                    .from(payments)
                    .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "succeeded")));

                const paid = agg[0]?.paid || 0;
                const totalRow = await db.select({ total: invoices.totalAmount })
                    .from(invoices)
                    .where(eq(invoices.id, invoiceId))
                    .limit(1);

                const total = Number(totalRow[0]?.total || 0);

                await db.update(invoices)
                    .set({
                        paidAmount: paid,
                        dueAmount: total - paid,
                        status: getInvoiceStatus(total, paid)
                    })
                    .where(eq(invoices.id, invoiceId));

                // Update booking status after successful payment
                if (operatorId) {
                    await updateBookingStatusAfterPayment(invoiceId, operatorId);
                }
            }
        }
        return { received: true };
    } catch (error) {
        return { received: false, error: error instanceof Error ? error.message : "Webhook processing failed" };
    }
}

// === Immediate Payment Confirmation ===
export async function confirmPayment(paymentIntentId: string, operatorId: string) {
    try {
        // Get operator's Stripe secret key
        const settingsArr = await db
            .select({ secret: integrationSettings.stripeSecretKey })
            .from(integrationSettings)
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        const settingsRow = settingsArr[0];
        if (!settingsRow?.secret) {
            return { success: false, error: "Stripe not configured for this operator" };
        }

        const stripe = new Stripe(safeDecryptStripeKey(settingsRow.secret), { apiVersion: "2023-08-16" as any });

        // Retrieve the payment intent from Stripe
        const intent = await stripe.paymentIntents.retrieve(paymentIntentId);

        if (intent.status !== "succeeded") {
            return { success: false, error: `Payment not succeeded. Status: ${intent.status}` };
        }

        // Check if payment is already processed
        const existingPayment = await db
            .select({ id: payments.id, status: payments.status })
            .from(payments)
            .where(eq(payments.stripeIntentId, paymentIntentId))
            .limit(1);

        if (existingPayment.length === 0) {
            return { success: false, error: "Payment record not found" };
        }

        if (existingPayment[0]?.status === "succeeded") {
            return { success: true, message: "Payment already confirmed" };
        }

        // Update payment status and amount in database
        await db.update(payments)
            .set({
                status: "succeeded",
                amount: intent.amount // Update with actual amount from Stripe
            })
            .where(eq(payments.stripeIntentId, paymentIntentId));

        // Update invoice totals
        const invoiceId = safeInvoiceIdConversion(intent.metadata.invoiceId);
        if (!invoiceId) {
            return { success: false, error: "Invalid invoice ID in payment metadata" };
        }

        // Calculate total paid amount: successful payments minus refunds
        const [paymentsRes, refundsRes] = await Promise.all([
            db.select({ total: sql<number>`SUM(${payments.amount})` })
                .from(payments)
                .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "succeeded")))
                .limit(1),
            db.select({ total: sql<number>`SUM(${payments.amount})` })
                .from(payments)
                .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "refund")))
                .limit(1)
        ]);

        const totalPayments = paymentsRes[0]?.total || 0;
        const totalRefunds = refundsRes[0]?.total || 0;
        const paid = totalPayments - totalRefunds;
        const totalRow = await db.select({ total: invoices.totalAmount })
            .from(invoices)
            .where(eq(invoices.id, invoiceId))
            .limit(1);

        const total = Number(totalRow[0]?.total || 0);

        const newStatus = getInvoiceStatus(total, paid);

        await db.update(invoices)
            .set({
                paidAmount: paid,
                dueAmount: total - paid,
                status: newStatus
            })
            .where(eq(invoices.id, invoiceId));

        // Update booking status after payment
        await updateBookingStatusAfterPayment(invoiceId, operatorId);

        return { success: true, message: "Payment confirmed successfully" };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Payment confirmation failed"
        };
    }
}



// GET Paginated payments
export async function getPaginatedPayments(params: Partial<PaymentQueryParams> = {}, operatorId: string) {
    // logSecurityEvent("PAYMENT_ACCESS", { operatorId, action: "paginated_list", params });

    const page = Math.max(1, params.page || DEFAULT_PAGE);
    const limit = Math.min(params.limit || DEFAULT_LIMIT, MAX_LIMIT);
    const offset = (page - 1) * limit;

    const whereConds: SQL[] = [eq(payments.operatorId, operatorId)];

    if (params.invoiceId !== undefined) whereConds.push(eq(payments.invoiceId, params.invoiceId));
    if (params.paymentType && params.paymentType !== "all") whereConds.push(eq(payments.paymentType, params.paymentType as any));
    if (params.status && params.status !== "all") whereConds.push(eq(payments.status, params.status));
    if (params.dateFrom) whereConds.push(sql`${payments.paymentDate} >= ${params.dateFrom}`);
    if (params.dateTo) whereConds.push(sql`${payments.paymentDate} <= ${params.dateTo}`);
    if (params.search) whereConds.push(ilike(payments.notes, `%${params.search}%`)!);

    const orderBy = (() => {
        const sortBy = params.sortBy || "createdAt";
        const sortOrder = params.sortOrder || "desc";
        if (sortBy === "id") return sortOrder === "asc" ? asc(payments.id) : desc(payments.id);
        if (sortBy === "paymentDate") return sortOrder === "asc" ? asc(payments.paymentDate) : desc(payments.paymentDate);
        if (sortBy === "amount") return sortOrder === "asc" ? asc(payments.amount) : desc(payments.amount);
        if (sortBy === "paymentType") return sortOrder === "asc" ? asc(payments.paymentType) : desc(payments.paymentType);
        return sortOrder === "asc" ? asc(payments.createdAt) : desc(payments.createdAt);
    })();

    const whereExpr = and(...whereConds);

    const totalRes = await db.select({ count: sql<number>`count(*)` }).from(payments).where(whereExpr);
    const total = totalRes[0]?.count || 0;

    const list = await db
        .select({
            id: payments.id,
            invoiceId: payments.invoiceId,
            invoiceNumber: invoices.invoiceNumber,
            amount: payments.amount,
            paymentDate: payments.paymentDate,
            paymentType: payments.paymentType,
            status: payments.status,
            notes: payments.notes,
            createdAt: payments.createdAt,
            updatedAt: payments.updatedAt,
        })
        .from(payments)
        .leftJoin(invoices, eq(invoices.id, payments.invoiceId))
        .where(whereExpr)
        .orderBy(orderBy)
        .limit(limit)
        .offset(offset);

    return {
        payments: list,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit) || 1,
            hasNext: page < Math.ceil(total / limit),
            hasPrev: page > 1,
        },
    };
}

// Payment Statistics Interface
export interface PaymentStats {
    totalAmount: number;
    totalCount: number;
    todayAmount: number;
    todayCount: number;
    thisWeekAmount: number;
    thisWeekCount: number;
    thisMonthAmount: number;
    thisMonthCount: number;
    averagePayment: number;
    methodBreakdown: {
        method: string;
        amount: number;
        count: number;
        percentage: number;
    }[];
    recentPayments: {
        id: number;
        amount: number;
        paymentDate: Date | null;
        paymentType: string;
        invoiceNumber: string | null;
        invoiceId: number | null;
        status: string | null;
        notes: string | null;
    }[];
}

// Get Payment Statistics
export async function getPaymentStats(): Promise<PaymentStats> {
    const result = await withFailSafeObject(async (operatorId) => {
        logSecurityEvent('PAYMENT_ACCESS', { operatorId, action: 'stats' });

        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() - now.getDay()); // Start of current week (Sunday)
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

        try {
            // Get all payments (excluding refunds for totals)
            const allPayments = await db
                .select({
                    amount: payments.amount,
                    paymentType: payments.paymentType,
                    paymentDate: payments.paymentDate,
                    status: payments.status,
                    stripeIntentId: payments.stripeIntentId,
                })
                .from(payments)
                .where(and(
                    eq(payments.operatorId, operatorId),
                    sql`${payments.status} != 'refund'`
                ));

            // Calculate basic stats
            const totalAmount = allPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            const totalCount = allPayments.length;
            const averagePayment = totalCount > 0 ? totalAmount / totalCount : 0;

            // Today's payments
            const todayPayments = allPayments.filter(p =>
                p.paymentDate && p.paymentDate >= todayStart
            );
            const todayAmount = todayPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            const todayCount = todayPayments.length;

            // This week's payments
            const weekPayments = allPayments.filter(p =>
                p.paymentDate && p.paymentDate >= weekStart
            );
            const thisWeekAmount = weekPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            const thisWeekCount = weekPayments.length;

            // This month's payments
            const monthPayments = allPayments.filter(p =>
                p.paymentDate && p.paymentDate >= monthStart
            );
            const thisMonthAmount = monthPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
            const thisMonthCount = monthPayments.length;

            // Enhanced payment method breakdown with Bank Transfer subdivision
            const methodTotals = allPayments.reduce((acc, payment) => {
                let method: string = payment.paymentType || 'Unknown';

                // Subdivide Bank Transfer into Manual and Wonderful
                if (method === 'Bank Transfer') {
                    // If there's a stripeIntentId, it's likely a Wonderful payment
                    // (since we reuse this field for Wonderful payment IDs)
                    method = payment.stripeIntentId ? 'Bank Transfer (Wonderful)' : 'Bank Transfer (Manual)';
                }

                if (!acc[method]) {
                    acc[method] = { amount: 0, count: 0 };
                }
                acc[method]!.amount += payment.amount || 0;
                acc[method]!.count += 1;
                return acc;
            }, {} as Record<string, { amount: number; count: number }>);

            const methodBreakdown = Object.entries(methodTotals).map(([method, data]) => ({
                method,
                amount: data.amount,
                count: data.count,
                percentage: totalAmount > 0 ? (data.amount / totalAmount) * 100 : 0,
            })).sort((a, b) => b.amount - a.amount);

            // Get recent payments (last 10)
            const recentPayments = await db
                .select({
                    id: payments.id,
                    amount: payments.amount,
                    paymentDate: payments.paymentDate,
                    paymentType: payments.paymentType,
                    invoiceNumber: invoices.invoiceNumber,
                    invoiceId: payments.invoiceId,
                    status: payments.status,
                    notes: payments.notes,
                })
                .from(payments)
                .leftJoin(invoices, eq(invoices.id, payments.invoiceId))
                .where(eq(payments.operatorId, operatorId))
                .orderBy(desc(payments.createdAt))
                .limit(10);

            return {
                totalAmount,
                totalCount,
                todayAmount,
                todayCount,
                thisWeekAmount,
                thisWeekCount,
                thisMonthAmount,
                thisMonthCount,
                averagePayment,
                methodBreakdown,
                recentPayments,
            };
        } catch (error) {
            console.error('Error fetching payment stats:', error);
            throw new Error('Failed to fetch payment statistics');
        }
    });

    // Handle null case from withFailSafeObject
    return result || {
        totalAmount: 0,
        totalCount: 0,
        todayAmount: 0,
        todayCount: 0,
        thisWeekAmount: 0,
        thisWeekCount: 0,
        thisMonthAmount: 0,
        thisMonthCount: 0,
        averagePayment: 0,
        methodBreakdown: [],
        recentPayments: [],
    };
} 