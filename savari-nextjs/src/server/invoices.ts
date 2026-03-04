"use server";

import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "~/db/drizzle";
import { businesses } from "~/db/schema/business-schema";
import { customers } from "~/db/schema/customer-schema";
import type { InvoiceStatus } from "~/db/schema/invoice-schema";
import { invoiceItems, invoices } from "~/db/schema/invoice-schema";
import { addresses, jobs, journeys, movements } from "~/db/schema/jobs-schema";
import { nominalCodes } from "~/db/schema/nominal-code";
import { payments } from "~/db/schema/payment-schema";
import { calculateInvoiceItemTotals, fromCents, sumMoney, toCents } from "~/lib/utils/financial";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { createInvoiceItemSchema, createInvoiceSchema, updateInvoiceSchema } from "~/lib/validations/invoice";
import { updateBookingStatusAfterPayment, updateBookingStatusOnInvoiceCreation, updateBookingStatusOnInvoiceVoid } from "~/server/booking-status";
import { getCurrentOperatorIdForUser } from "~/server/services/require-user";

type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
type CreateInvoiceItemInput = z.infer<typeof createInvoiceItemSchema>;
type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;

/**
 * Send booking confirmation email after invoice creation
 * This ensures the invoice-first workflow as per business requirements
 */
async function sendBookingConfirmationEmail(invoiceId: number, operatorId: string) {
    // REMOVED: This function was incorrectly sending "Quote Accepted" emails to the sales team
    // whenever an invoice was created. This is wrong because:
    // 1. Invoice creation ≠ Quote acceptance (these are different events)
    // 2. "Quote Accepted" emails should only be sent when customer actually accepts a quote
    // 3. Invoice creation emails (if needed) should go to the customer, not sales team
    // 
    // According to BOOKING_CONFIRMATION_LOGIC.md, booking confirmation emails should be sent
    // at specific trigger points based on customer type and payment status, not during invoice creation.
    // 
    // If booking confirmation emails are needed, they should be handled by:
    // - updateBookingStatusAfterPayment() for payment-triggered confirmations
    // - updateBookingStatusOnInvoiceCreation() for credit customer confirmations
    // - Separate customer notification functions (not quote acceptance notifications)

    console.log(`Invoice ${invoiceId} created for operator ${operatorId} - booking confirmation emails handled by status update functions`);
}

export type InvoiceQueryParams = {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    type?: string;
    customerId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    requiredDeposit?: boolean;
    sortBy?: "id" | "invoiceDate" | "dueDate" | "totalAmount" | "status" | "createdAt";
    sortOrder?: "asc" | "desc";
};

export interface InvoiceStats {
    totalCount: number;
    totalValue: number;
    paidCount: number;
    paidValue: number;
    unpaidCount: number;
    unpaidValue: number;
    partPaidCount: number;
    partPaidValue: number;
    overdueCount: number;
    overdueValue: number;
    depositOverdueCount: number;
    depositOverdueValue: number;
    voidedCount: number;
    voidedValue: number;
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// Helper function to format invoice response
function formatInvoiceResponse(invoice: any, includeItems: boolean = true) {
    const response: any = {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        customerId: invoice.customerId,
        customer: {
            id: invoice.customerId,
            firstName: invoice.customerFirstName,
            lastName: invoice.customerLastName,
            name: `${invoice.customerFirstName || ''} ${invoice.customerLastName || ''}`.trim(),
            email: invoice.customerEmail,
            phone: invoice.customerPhone,
            addressLine1: invoice.customerAddressLine1,
            addressLine2: invoice.customerAddressLine2,
            city: invoice.customerCity,
            postcode: invoice.customerPostcode,
            country: invoice.customerCountry,
            notes: invoice.customerNotes,
            status: invoice.customerStatus,
            // customer dynamic counts removed
        },
        business: invoice.businessId ? {
            id: invoice.businessId,
            name: invoice.businessName,
            email: invoice.businessEmail,
            phone: invoice.businessPhone,
            addressLine1: invoice.businessAddressLine1,
            addressLine2: invoice.businessAddressLine2,
            city: invoice.businessCity,
            postcode: invoice.businessPostcode,
            country: invoice.businessCountry,
            paymentTerms: invoice.businessPaymentTerms,
            status: invoice.businessStatus,
            quotes: invoice.businessQuotes,
            invoices: invoice.businessInvoices,
            bookings: invoice.businessBookings,
        } : null,
        invoiceDate: invoice.invoiceDate,
        dueDate: invoice.dueDate,
        purchaseOrderNumber: invoice.purchaseOrderNumber,
        type: invoice.type,
        totalAmount: invoice.totalAmount,
        dueAmount: invoice.dueAmount,
        paidAmount: invoice.paidAmount,
        requiredDeposit: invoice.requiredDeposit,
        depositDueDate: invoice.depositDueDate,
        status: invoice.status,
        notes: invoice.notes,
        terms: invoice.terms,
        createdAt: invoice.createdAt,
        updatedAt: invoice.updatedAt,
    };

    if (includeItems && invoice.items) {
        response.items = invoice.items.map((item: any) => ({
            id: item.id,
            jobId: item.jobId,
            nominalCodeId: item.nominalCodeId,
            nominalCode: item.nominalCode ? {
                id: item.nominalCode.id,
                title: item.nominalCode.title,
                nominalNumber: item.nominalCode.nominalNumber,
            } : null,
            description: item.description,
            quantity: item.quantity,
            unitCost: item.unitCost,
            taxAmount: item.taxAmount,
            vat: item.vat,
            vatType: item.vatType,
            totalAmount: item.totalAmount,
        }));
    }

    // Include payments if available
    if (invoice.payments) {
        response.payments = invoice.payments.map((payment: any) => ({
            id: payment.id,
            amount: payment.amount,
            paymentDate: payment.paymentDate,
            paymentType: payment.paymentType,
            status: payment.status,
            notes: payment.notes,
            createdAt: payment.createdAt,
            updatedAt: payment.updatedAt,
            // Add helper fields for UI display
            isRefund: payment.status === "refund",
            displayAmount: payment.status === "refund" ? -Math.abs(payment.amount) : payment.amount
        }));
    }

    // Include journeys if available
    if (invoice.journeys) {
        response.journeys = invoice.journeys;
    }

    // Include movements if available
    if (invoice.movements) {
        response.movements = invoice.movements;
    }

    return response;
}

// Check if job already has an active invoice
async function hasActiveInvoice(jobId: number, operatorId: string): Promise<boolean> {
    const activeInvoice = await db
        .select({ id: invoices.id })
        .from(invoices)
        .innerJoin(invoiceItems, eq(invoiceItems.invoiceId, invoices.id))
        .where(
            and(
                eq(invoiceItems.jobId, jobId),
                eq(invoices.operatorId, operatorId),
                sql`${invoices.status} != 'Voided'`,
                isNull(invoices.deletedAt)
            )
        )
        .limit(1);

    return activeInvoice.length > 0;
}

// Get job details for invoice creation (JOB DETAILS)
export async function getJobForInvoice(jobId: number): Promise<any> {
    console.log('[getJobForInvoice] Starting with jobId:', jobId);

    return withFailSafeObject(async (operatorId) => {
        console.log('[getJobForInvoice] Got operatorId:', operatorId);

        // Add more detailed logging
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'get_job_for_invoice', jobId });

        const job = await db
            .select({
                id: jobs.id,
                type: jobs.type,
                bookingStatus: jobs.bookingStatus,
                quoteStatus: jobs.quoteStatus,
                jobDate: jobs.jobDate,
                notes: jobs.notes,
                customerId: jobs.customerId,
                customerReference: jobs.customerReference,
                totalPrice: jobs.totalPrice,
                prefix: jobs.prefix,
                // Add customer details
                customerFirstName: customers.firstName,
                customerLastName: customers.lastName,
                customerEmail: customers.email,
                customerPhone: customers.phone,
                customerAddressLine1: customers.addressLine1,
                customerAddressLine2: customers.addressLine2,
                customerCity: customers.city,
                customerPostcode: customers.postcode,
                customerCountry: customers.country,
                customerBusinessId: customers.businessId,
                // Business details
                businessId: businesses.id,
                businessName: businesses.name,
                businessEmail: businesses.email,
                businessPhone: businesses.phone,
                businessAddressLine1: businesses.addressLine1,
                businessAddressLine2: businesses.addressLine2,
                businessCity: businesses.city,
                businessPostcode: businesses.postcode,
                businessCountry: businesses.country,
                businessPaymentTerms: businesses.paymentTerms,
                businessStatus: businesses.status,
                businessQuotes: businesses.quotes,
                businessInvoices: businesses.invoices,
                businessBookings: businesses.bookings,
            })
            .from(jobs)
            .innerJoin(customers, eq(customers.id, jobs.customerId))
            .leftJoin(businesses, eq(businesses.id, customers.businessId))
            .where(
                and(
                    eq(jobs.id, jobId),
                    eq(jobs.operatorId, operatorId)
                )
            )
            .limit(1);

        if (job.length === 0) {
            throw new Error("Job not found");
        }

        const jobData = job[0];

        if (!jobData) {
            throw new Error("Job data not found");
        }

        // Format customer and business data in a structured way
        const formattedJobData = {
            ...jobData,
            customer: {
                id: jobData.customerId,
                firstName: jobData.customerFirstName,
                lastName: jobData.customerLastName,
                email: jobData.customerEmail,
                phone: jobData.customerPhone,
                addressLine1: jobData.customerAddressLine1,
                addressLine2: jobData.customerAddressLine2,
                city: jobData.customerCity,
                postcode: jobData.customerPostcode,
                country: jobData.customerCountry,
                businessId: jobData.customerBusinessId
            },
            business: jobData.businessId ? {
                id: jobData.businessId,
                name: jobData.businessName,
                email: jobData.businessEmail,
                phone: jobData.businessPhone,
                addressLine1: jobData.businessAddressLine1,
                addressLine2: jobData.businessAddressLine2,
                city: jobData.businessCity,
                postcode: jobData.businessPostcode,
                country: jobData.businessCountry,
                paymentTerms: jobData.businessPaymentTerms,
                status: jobData.businessStatus,
                quotes: jobData.businessQuotes,
                invoices: jobData.businessInvoices,
                bookings: jobData.businessBookings,
            } : null
        };

        // Validate if job can create invoice
        const canCreateInvoice = formattedJobData.type === 'Booking' && (formattedJobData.bookingStatus === 'Provisional' || formattedJobData.bookingStatus === 'Confirmed');
        if (!canCreateInvoice) {
            throw new Error("This job cannot create an invoice. Only Booking type jobs with Provisional or Confirmed status can create invoices.");
        }

        // Check if job already has an active invoice
        if (await hasActiveInvoice(jobId, operatorId)) {
            throw new Error("This job already has an active invoice. Please void the existing invoice before creating a new one.");
        }

        // Get all journeys for this job with their addresses
        const jobJourneys = await db
            .select({
                id: journeys.id,
                jobId: journeys.jobId,
                flightNumber: journeys.flightNumber,
                notes: journeys.notes,
                name: journeys.name,
                isReturn: journeys.isReturn,
                collectionAddressId: journeys.collectionAddressId,
                destinationAddressId: journeys.destinationAddressId,
                returnCollectionAddressId: journeys.returnCollectionAddressId,
                returnDestinationAddressId: journeys.returnDestinationAddressId,
                // Collection address details
                collectionName: addresses.name,
                collectionFirstLineAddress: addresses.firstLineAddress,
                collectionSecondLineAddress: addresses.secondLineAddress,
                collectionCountry: addresses.country,
                collectionCounty: addresses.county,
                collectionPostCode: addresses.postCode,
                collectionLatitude: addresses.latitude,
                collectionLongitude: addresses.longitude,
                collectionDepartureDate: addresses.departureDate,
                collectionArrivalDate: addresses.arrivalDate,
                collectionPassengers: addresses.passengers,
            })
            .from(journeys)
            .leftJoin(addresses, eq(addresses.id, journeys.collectionAddressId))
            .where(eq(journeys.jobId, jobId));

        // Get destination addresses in a separate query
        const destinationAddresses = await db
            .select({
                journeyId: journeys.id,
                // Destination address details
                destinationName: addresses.name,
                destinationFirstLineAddress: addresses.firstLineAddress,
                destinationSecondLineAddress: addresses.secondLineAddress,
                destinationCountry: addresses.country,
                destinationCounty: addresses.county,
                destinationPostCode: addresses.postCode,
                destinationLatitude: addresses.latitude,
                destinationLongitude: addresses.longitude,
                destinationDepartureDate: addresses.departureDate,
                destinationArrivalDate: addresses.arrivalDate,
                destinationPassengers: addresses.passengers,
            })
            .from(journeys)
            .leftJoin(addresses, eq(addresses.id, journeys.destinationAddressId))
            .where(eq(journeys.jobId, jobId));

        // Create a map of destination addresses by journey ID
        const destinationAddressMap = destinationAddresses.reduce((acc, curr) => {
            acc[curr.journeyId] = {
                name: curr.destinationName,
                firstLineAddress: curr.destinationFirstLineAddress,
                secondLineAddress: curr.destinationSecondLineAddress,
                country: curr.destinationCountry,
                county: curr.destinationCounty,
                postCode: curr.destinationPostCode,
                latitude: curr.destinationLatitude,
                longitude: curr.destinationLongitude,
                departureDate: curr.destinationDepartureDate,
                arrivalDate: curr.destinationArrivalDate,
                passengers: curr.destinationPassengers,
            };
            return acc;
        }, {} as Record<number, any>);

        // Combine journey data with addresses
        const journeysWithAddresses = jobJourneys.map(journey => ({
            id: journey.id,
            jobId: journey.jobId,
            flightNumber: journey.flightNumber,
            notes: journey.notes,
            name: journey.name,
            isReturn: journey.isReturn,
            collectionAddressId: journey.collectionAddressId,
            destinationAddressId: journey.destinationAddressId,
            returnCollectionAddressId: journey.returnCollectionAddressId,
            returnDestinationAddressId: journey.returnDestinationAddressId,
            collectionAddress: journey.collectionAddressId ? {
                id: journey.collectionAddressId,
                name: journey.collectionName,
                firstLineAddress: journey.collectionFirstLineAddress,
                secondLineAddress: journey.collectionSecondLineAddress,
                country: journey.collectionCountry,
                county: journey.collectionCounty,
                postCode: journey.collectionPostCode,
                latitude: journey.collectionLatitude,
                longitude: journey.collectionLongitude,
                departureDate: journey.collectionDepartureDate,
                arrivalDate: journey.collectionArrivalDate,
                passengers: journey.collectionPassengers,
            } : null,
            destinationAddress: journey.destinationAddressId ? destinationAddressMap[journey.id] : null,
        }));

        // Get all movements for this job with their associated journeys
        const jobMovements = await db
            .select({
                id: movements.id,
                journeyId: movements.journeyId,
                price: movements.price,
                vat: movements.vat,
                vatType: movements.vatType,
                totalPrice: movements.totalPrice,
                vehicleTypeId: movements.vehicleTypeId,
                numberOfDrivers: movements.numberOfDrivers,
            })
            .from(movements)
            .innerJoin(journeys, eq(journeys.id, movements.journeyId))
            .where(eq(journeys.jobId, jobId));

        return {
            ...formattedJobData,
            journeys: journeysWithAddresses,
            movements: jobMovements,
        };
    });
}

// Get customer details with business info
export async function getCustomerWithBusiness(customerId: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        const customer = await db
            .select({
                id: customers.id,
                firstName: customers.firstName,
                lastName: customers.lastName,
                email: customers.email,
                phone: customers.phone,
                businessId: customers.businessId,
            })
            .from(customers)
            .where(
                and(
                    eq(customers.id, customerId),
                    eq(customers.operatorId, operatorId),
                    eq(customers.status, true),
                    isNull(customers.deletedAt)
                )
            )
            .limit(1);

        if (customer.length === 0) {
            return null;
        }

        const customerData = customer[0];

        if (!customerData) {
            return null;
        }

        let businessData = null;

        if (customerData.businessId) {
            const business = await db
                .select({
                    id: businesses.id,
                    name: businesses.name,
                    email: businesses.email,
                    phone: businesses.phone,
                })
                .from(businesses)
                .where(
                    and(
                        eq(businesses.id, customerData.businessId),
                        eq(businesses.operatorId, operatorId),
                        eq(businesses.status, true),
                        isNull(businesses.deletedAt)
                    )
                )
                .limit(1);

            businessData = business[0] || null;
        }

        return {
            ...customerData,
            business: businessData,
        };
    });
}

// Get active customers
export async function getActiveCustomers(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'get_active_customers' });

        const customersData = await db
            .select({
                id: customers.id,
                firstName: customers.firstName,
                lastName: customers.lastName,
                email: customers.email,
                phone: customers.phone,
                businessId: customers.businessId,
            })
            .from(customers)
            .where(
                and(
                    eq(customers.operatorId, operatorId),
                    eq(customers.status, true),
                    isNull(customers.deletedAt)
                )
            )
            .orderBy(asc(customers.firstName));

        // Get business info for customers that have businessId
        const customersWithBusiness = await Promise.all(
            customersData.map(async (customer) => {
                let businessData = null;
                if (customer.businessId) {
                    const business = await db
                        .select({
                            id: businesses.id,
                            name: businesses.name,
                            email: businesses.email,
                            phone: businesses.phone,
                        })
                        .from(businesses)
                        .where(
                            and(
                                eq(businesses.id, customer.businessId),
                                eq(businesses.operatorId, operatorId),
                                eq(businesses.status, true),
                                isNull(businesses.deletedAt)
                            )
                        )
                        .limit(1);

                    businessData = business[0] || null;
                }

                return {
                    ...customer,
                    business: businessData,
                };
            })
        );

        return customersWithBusiness;
    });
}

// Get primary nominal code
export async function getPrimaryNominalCode(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        const primaryCode = await db
            .select()
            .from(nominalCodes)
            .where(
                and(
                    eq(nominalCodes.operatorId, operatorId),
                    isNull(nominalCodes.deletedAt)
                )
            )
            .limit(1);

        return primaryCode[0] || null;
    });
}

// Get all nominal codes
export async function getNominalCodes(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        return await db
            .select()
            .from(nominalCodes)
            .where(eq(nominalCodes.operatorId, operatorId))
            .orderBy(asc(nominalCodes.title));
    });
}


async function generateInvoiceNumber(operatorId: string): Promise<string> {
    const MAX_RETRY_ATTEMPTS = 5;
    let attempt = 0;

    while (attempt < MAX_RETRY_ATTEMPTS) {
        try {
            // Use a transaction to ensure atomicity
            const tx = db; // Neon: run without explicit transaction
            const result = await (async () => {
                // Get ALL invoices for this operator to find the highest invoice number
                const allInvoices = await tx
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

                // Double-check uniqueness within the transaction
                const existingInvoice = await tx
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
            })();

            return result;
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

// CREATE INVOICE
export async function createInvoice(data: CreateInvoiceInput): Promise<any> {
    // Get operator context with explicit error handling
    const operatorId = await getCurrentOperatorIdForUser();
    if (!operatorId) {
        throw new Error("Authentication required. Please log in and select an operator.");
    }

    logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'create_invoice', data });

    try {
        // Validate input data
        const validatedData = createInvoiceSchema.parse(data);
        // Validate customer exists
        const customer = await db
            .select({
                id: customers.id,
                firstName: customers.firstName,
                lastName: customers.lastName,
                businessId: customers.businessId,
            })
            .from(customers)
            .where(
                and(
                    eq(customers.id, validatedData.customerId),
                    eq(customers.operatorId, operatorId),
                    eq(customers.status, true),
                    isNull(customers.deletedAt)
                )
            )
            .limit(1);


        if (customer.length === 0) {
            throw new Error("Customer not found");
        }

        // Generate invoice number
        const invoiceNumber = await generateInvoiceNumber(operatorId);

        // Calculate totals with precise decimal handling
        const processedItems = validatedData.items.map((item) => {
            const vatPercentage = parseFloat(item.vat?.toString() || '0');
            // Frontend sends amounts in cents, so convert to decimal for calculation
            const unitCostDecimal = fromCents(item.unitCost);
            const { baseAmount, taxAmount, totalAmount } = calculateInvoiceItemTotals(
                unitCostDecimal,
                item.quantity,
                vatPercentage
            );

            return {
                ...item,
                taxAmount: toCents(taxAmount),     // Convert to cents for database
                totalAmount: toCents(totalAmount), // Convert to cents for database
                baseAmount: toCents(baseAmount),   // Convert to cents for database
            };
        });

        // Calculate final totals in cents (items are already in cents)
        const totalAmount = processedItems.reduce((sum, item) => sum + item.totalAmount, 0);
        const totalTax = processedItems.reduce((sum, item) => sum + item.taxAmount, 0);

        // Use transaction to ensure atomicity
        const tx = db; // Neon: run without explicit transaction
        const result = await (async () => {
            // Create invoice
            const [newInvoice] = await tx
                .insert(invoices)
                .values({
                    operatorId,
                    customerId: validatedData.customerId,
                    invoiceDate: validatedData.invoiceDate || new Date(), // Ensure invoice date is always set
                    dueDate: validatedData.dueDate,
                    purchaseOrderNumber: validatedData.purchaseOrderNumber,
                    invoiceNumber,
                    type: validatedData.type || "Single",
                    totalAmount,
                    dueAmount: totalAmount,
                    paidAmount: 0,
                    requiredDeposit: validatedData.requiredDeposit || false,
                    depositDueDate: validatedData.depositDueDate,
                    notes: validatedData.notes,
                    terms: validatedData.terms,
                    status: validatedData.status || "Unpaid", // Use the status from client if provided
                    createdAt: new Date(),
                    updatedAt: new Date(),
                })
                .returning();

            if (!newInvoice) {
                throw new Error("Failed to create invoice");
            }


            // Create invoice items
            if (processedItems.length > 0) {
                await tx.insert(invoiceItems).values(
                    processedItems.map((item) => ({
                        invoiceId: newInvoice.id,
                        jobId: item.jobId,
                        nominalCodeId: item.nominalCodeId,
                        description: item.description,
                        quantity: item.quantity,
                        unitCost: item.unitCost,
                        taxAmount: item.taxAmount,
                        vat: item.vat?.toString() || '0',
                        vatType: item.vatType,
                        totalAmount: item.totalAmount,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    }))
                );
            }

            // Insert payments if provided
            const paymentEntries = validatedData.payments ?? [];
            const initialPaidAmountDecimal = sumMoney(paymentEntries.map((p: any) => p.amount));
            const initialPaidAmount = toCents(initialPaidAmountDecimal);

            // Start with the client-provided status, or default to "Unpaid"
            let invoiceStatus = (validatedData.status || "Unpaid") as InvoiceStatus;

            // Determine invoice status based on payments for ALL customers
            // Credit businesses should use normal invoice statuses, NOT "Credit" status
            if (initialPaidAmount >= totalAmount) {
                invoiceStatus = initialPaidAmount === totalAmount ? "Paid" : "Overpaid";
            } else if (initialPaidAmount > 0) {
                invoiceStatus = "Part Paid";
            }

            // Update invoice totals
            await tx
                .update(invoices)
                .set({
                    totalAmount,
                    dueAmount: totalAmount - initialPaidAmount,
                    paidAmount: initialPaidAmount,
                    status: invoiceStatus,  // <-- This overwrites the client-provided status
                    updatedAt: new Date(),
                })
                .where(eq(invoices.id, newInvoice.id));

            // Insert payments
            if (paymentEntries.length > 0) {
                await tx.insert(payments).values(
                    paymentEntries.map((p: any) => ({
                        operatorId,
                        invoiceId: newInvoice.id,
                        amount: p.amount,
                        paymentDate: p.paymentDate || new Date(), // Ensure payment date is always set
                        paymentType: p.paymentType,
                        notes: p.notes,
                        status: "succeeded", // Set status to succeeded for manual payments
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    }))
                );
            }

            return newInvoice;
        })();

        // Get full invoice with customer and items including nominal code details
        const fullInvoice = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                customerId: invoices.customerId,
                customerName: sql<string>`CONCAT(${customers.firstName}, ' ', ${customers.lastName})`,
                businessName: businesses.name,
                invoiceDate: invoices.invoiceDate,
                dueDate: invoices.dueDate,
                purchaseOrderNumber: invoices.purchaseOrderNumber,
                type: invoices.type,
                totalAmount: invoices.totalAmount,
                dueAmount: invoices.dueAmount,
                paidAmount: invoices.paidAmount,
                requiredDeposit: invoices.requiredDeposit,
                status: invoices.status,
                notes: invoices.notes,
                terms: invoices.terms,
                createdAt: invoices.createdAt,
                updatedAt: invoices.updatedAt,
            })
            .from(invoices)
            .innerJoin(customers, eq(customers.id, invoices.customerId))
            .leftJoin(businesses, eq(businesses.id, customers.businessId))
            .where(eq(invoices.id, result.id))
            .limit(1);

        // Get invoice items with nominal code details
        const items = await db
            .select({
                id: invoiceItems.id,
                jobId: invoiceItems.jobId,
                nominalCodeId: invoiceItems.nominalCodeId,
                description: invoiceItems.description,
                quantity: invoiceItems.quantity,
                unitCost: invoiceItems.unitCost,
                taxAmount: invoiceItems.taxAmount,
                vat: invoiceItems.vat,
                vatType: invoiceItems.vatType,
                totalAmount: invoiceItems.totalAmount,
                // Nominal code details
                nominalCodeTitle: nominalCodes.title,
                nominalCodeNumber: nominalCodes.nominalNumber,
            })
            .from(invoiceItems)
            .leftJoin(nominalCodes, eq(nominalCodes.id, invoiceItems.nominalCodeId))
            .where(eq(invoiceItems.invoiceId, result.id));

        const itemsWithNominalCode = items.map(item => ({
            id: item.id,
            jobId: item.jobId,
            nominalCodeId: item.nominalCodeId,
            nominalCode: item.nominalCodeId ? {
                id: item.nominalCodeId,
                title: item.nominalCodeTitle,
                nominalNumber: item.nominalCodeNumber,
            } : null,
            description: item.description,
            quantity: item.quantity,
            unitCost: item.unitCost,
            taxAmount: item.taxAmount,
            vat: item.vat,
            vatType: item.vatType,
            totalAmount: item.totalAmount,
        }));

        const invoiceData = { ...fullInvoice[0], items: itemsWithNominalCode };

        // Update booking status on invoice creation
        await updateBookingStatusOnInvoiceCreation(result.id, operatorId);

        // Send booking confirmation email after invoice creation (invoice-first workflow)
        await sendBookingConfirmationEmail(result.id, operatorId);

        return formatInvoiceResponse(invoiceData, true);
    } catch (error) {
        throw error;
    }
}

// GET PAGINATED INVOICES
export async function getPaginatedInvoices(params: Partial<InvoiceQueryParams> = {}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'paginated_list', params });

        const page = Math.max(1, params.page || DEFAULT_PAGE);
        const limit = Math.min(params.limit || DEFAULT_LIMIT, MAX_LIMIT);
        const offset = (page - 1) * limit;

        // Build where conditions array
        const whereConditions: SQL[] = [
            eq(invoices.operatorId, operatorId),
            isNull(invoices.deletedAt)
        ];

        // Add optional filters
        if (params.search) {
            whereConditions.push(
                or(
                    ilike(invoices.invoiceNumber, `%${params.search}%`),
                    ilike(invoices.notes, `%${params.search}%`),
                    ilike(invoices.purchaseOrderNumber, `%${params.search}%`)
                )!
            );
        }

        if (params.status && params.status !== 'all') {
            // Handle special filter cases that require custom logic
            if (params.status === 'Overdue') {
                // Filter for invoices that are past due date and not paid
                whereConditions.push(
                    and(
                        sql`${invoices.dueDate} < NOW()`,
                        sql`${invoices.dueAmount} > 0`,
                        sql`${invoices.status} != 'Paid'`,
                        sql`${invoices.status} != 'Voided'`
                    )!
                );
            } else if (params.status === 'Deposit Overdue') {
                // Filter for deposit invoices that are past due date
                whereConditions.push(
                    and(
                        eq(invoices.requiredDeposit, true),
                        sql`${invoices.dueDate} < NOW()`,
                        sql`${invoices.dueAmount} > 0`,
                        sql`${invoices.status} != 'Paid'`,
                        sql`${invoices.status} != 'Voided'`
                    )!
                );
            } else {
                // Standard status filtering
                whereConditions.push(eq(invoices.status, params.status as any));
            }
        } else {
            // When no specific status is selected (All), exclude voided invoices
            whereConditions.push(sql`${invoices.status} != 'Voided'`);
        }

        if (params.type && params.type !== 'all') {
            whereConditions.push(eq(invoices.type, params.type as any));
        }

        if (params.customerId) {
            whereConditions.push(eq(invoices.customerId, params.customerId));
        }

        if (params.dateFrom) {
            whereConditions.push(sql`${invoices.invoiceDate} >= ${params.dateFrom}`);
        }

        if (params.dateTo) {
            whereConditions.push(sql`${invoices.invoiceDate} <= ${params.dateTo}`);
        }

        if (params.requiredDeposit !== undefined) {
            whereConditions.push(eq(invoices.requiredDeposit, params.requiredDeposit));
        }

        // Build order by
        const sortBy = params.sortBy || 'createdAt';
        const sortOrder = params.sortOrder || 'desc';

        // Safely build order by clause
        let orderByClause;
        if (sortBy === 'id') {
            orderByClause = sortOrder === 'asc' ? asc(invoices.id) : desc(invoices.id);
        } else if (sortBy === 'invoiceDate') {
            orderByClause = sortOrder === 'asc' ? asc(invoices.invoiceDate) : desc(invoices.invoiceDate);
        } else if (sortBy === 'dueDate') {
            orderByClause = sortOrder === 'asc' ? asc(invoices.dueDate) : desc(invoices.dueDate);
        } else if (sortBy === 'totalAmount') {
            orderByClause = sortOrder === 'asc' ? asc(invoices.totalAmount) : desc(invoices.totalAmount);
        } else if (sortBy === 'status') {
            orderByClause = sortOrder === 'asc' ? asc(invoices.status) : desc(invoices.status);
        } else {
            orderByClause = sortOrder === 'asc' ? asc(invoices.createdAt) : desc(invoices.createdAt);
        }

        // Build where condition - always include at least the base conditions
        const whereCondition = and(...whereConditions);

        try {
            // Get total count
            const totalResult = await db
                .select({ count: sql<number>`count(*)` })
                .from(invoices)
                .where(whereCondition);

            const total = totalResult[0]?.count || 0;

            // Get invoices with customer and business info
            const invoicesList = await db
                .select({
                    id: invoices.id,
                    invoiceNumber: invoices.invoiceNumber,
                    customerId: invoices.customerId,
                    invoiceDate: invoices.invoiceDate,
                    dueDate: invoices.dueDate,
                    purchaseOrderNumber: invoices.purchaseOrderNumber,
                    type: invoices.type,
                    totalAmount: invoices.totalAmount,
                    dueAmount: invoices.dueAmount,
                    paidAmount: invoices.paidAmount,
                    requiredDeposit: invoices.requiredDeposit,
                    status: invoices.status,
                    notes: invoices.notes,
                    terms: invoices.terms,
                    createdAt: invoices.createdAt,
                    updatedAt: invoices.updatedAt,
                    // Customer details
                    customerFirstName: customers.firstName,
                    customerLastName: customers.lastName,
                    customerEmail: customers.email,
                    customerPhone: customers.phone,
                    customerAddressLine1: customers.addressLine1,
                    customerAddressLine2: customers.addressLine2,
                    customerCity: customers.city,
                    customerPostcode: customers.postcode,
                    customerCountry: customers.country,
                    customerNotes: customers.notes,
                    customerStatus: customers.status,
                    // removed customer static count columns
                    // Business details
                    businessId: businesses.id,
                    businessName: businesses.name,
                    businessEmail: businesses.email,
                    businessPhone: businesses.phone,
                    businessAddressLine1: businesses.addressLine1,
                    businessAddressLine2: businesses.addressLine2,
                    businessCity: businesses.city,
                    businessPostcode: businesses.postcode,
                    businessCountry: businesses.country,
                    businessPaymentTerms: businesses.paymentTerms,
                    businessStatus: businesses.status,
                    businessQuotes: businesses.quotes,
                    businessInvoices: businesses.invoices,
                    businessBookings: businesses.bookings,
                })
                .from(invoices)
                .innerJoin(customers, eq(customers.id, invoices.customerId))
                .leftJoin(businesses, eq(businesses.id, customers.businessId))
                .where(whereCondition)
                .orderBy(orderByClause)
                .limit(limit)
                .offset(offset);

            // Always include items with nominal code details in a single optimized query
            const invoicesWithItems: any[] = invoicesList.map(invoice => ({ ...invoice, items: [] }));

            if (invoicesList.length > 0) {
                const invoiceIds = invoicesList.map(invoice => invoice.id);

                // Single query to get all items with nominal code details
                const itemsWithNominalCodes = await db
                    .select({
                        invoiceId: invoiceItems.invoiceId,
                        id: invoiceItems.id,
                        jobId: invoiceItems.jobId,
                        nominalCodeId: invoiceItems.nominalCodeId,
                        description: invoiceItems.description,
                        quantity: invoiceItems.quantity,
                        unitCost: invoiceItems.unitCost,
                        taxAmount: invoiceItems.taxAmount,
                        vat: invoiceItems.vat,
                        vatType: invoiceItems.vatType,
                        totalAmount: invoiceItems.totalAmount,
                        // Nominal code details
                        nominalCodeTitle: nominalCodes.title,
                        nominalCodeNumber: nominalCodes.nominalNumber,
                    })
                    .from(invoiceItems)
                    .leftJoin(nominalCodes, eq(nominalCodes.id, invoiceItems.nominalCodeId))
                    .where(inArray(invoiceItems.invoiceId, invoiceIds))
                    .orderBy(invoiceItems.invoiceId, invoiceItems.id);

                // Group items by invoice ID
                const itemsByInvoiceId: Record<number, any[]> = {};

                itemsWithNominalCodes.forEach(item => {
                    if (!itemsByInvoiceId[item.invoiceId]) {
                        itemsByInvoiceId[item.invoiceId] = [];
                    }

                    itemsByInvoiceId[item.invoiceId]!.push({
                        id: item.id,
                        jobId: item.jobId,
                        nominalCodeId: item.nominalCodeId,
                        nominalCode: item.nominalCodeId ? {
                            id: item.nominalCodeId,
                            title: item.nominalCodeTitle || null,
                            nominalNumber: item.nominalCodeNumber || null,
                        } : null,
                        description: item.description,
                        quantity: item.quantity,
                        unitCost: item.unitCost,
                        taxAmount: item.taxAmount,
                        vat: item.vat,
                        vatType: item.vatType,
                        totalAmount: item.totalAmount,
                    });
                });

                // Attach items to invoices
                invoicesWithItems.forEach((invoice) => {
                    invoice.items = itemsByInvoiceId[invoice.id] || [];
                });
            }

            const result = {
                invoices: invoicesWithItems.map(invoice => formatInvoiceResponse(invoice, true)),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit) || 1,
                    hasNext: page < Math.ceil(total / limit),
                    hasPrev: page > 1,
                },
            };

            return result;

        } catch (error) {
            throw new Error(`Failed to fetch invoices: ${(error as Error).message || 'Unknown error'}`);
        }
    });
}

// GET SINGLE INVOICE
export async function getInvoiceById(invoiceId: number): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'get_single', invoiceId });

        const invoice = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                customerId: invoices.customerId,
                invoiceDate: invoices.invoiceDate,
                dueDate: invoices.dueDate,
                purchaseOrderNumber: invoices.purchaseOrderNumber,
                type: invoices.type,
                totalAmount: invoices.totalAmount,
                depositDueDate: invoices.depositDueDate,
                dueAmount: invoices.dueAmount,
                paidAmount: invoices.paidAmount,
                requiredDeposit: invoices.requiredDeposit,
                status: invoices.status,
                notes: invoices.notes,
                terms: invoices.terms,
                createdAt: invoices.createdAt,
                updatedAt: invoices.updatedAt,
                // Customer details
                customerFirstName: customers.firstName,
                customerLastName: customers.lastName,
                customerEmail: customers.email,
                customerPhone: customers.phone,
                customerAddressLine1: customers.addressLine1,
                customerAddressLine2: customers.addressLine2,
                customerCity: customers.city,
                customerPostcode: customers.postcode,
                customerCountry: customers.country,
                customerNotes: customers.notes,
                customerStatus: customers.status,
                // Business details
                businessId: businesses.id,
                businessName: businesses.name,
                businessEmail: businesses.email,
                businessPhone: businesses.phone,
                businessAddressLine1: businesses.addressLine1,
                businessAddressLine2: businesses.addressLine2,
                businessCity: businesses.city,
                businessPostcode: businesses.postcode,
                businessCountry: businesses.country,
                businessPaymentTerms: businesses.paymentTerms,
                businessStatus: businesses.status,
                businessQuotes: businesses.quotes,
                businessInvoices: businesses.invoices,
                businessBookings: businesses.bookings,
            })
            .from(invoices)
            .innerJoin(customers, eq(customers.id, invoices.customerId))
            .leftJoin(businesses, eq(businesses.id, customers.businessId))
            .where(
                and(
                    eq(invoices.id, invoiceId),
                    eq(invoices.operatorId, operatorId),
                    isNull(invoices.deletedAt)
                )
            )
            .limit(1);

        if (invoice.length === 0) {
            throw new Error("Invoice not found");
        }

        const invoiceData = invoice[0];
        if (!invoiceData) {
            throw new Error("Invoice not found");
        }

        // Get invoice items with nominal code details
        const items = await db
            .select({
                id: invoiceItems.id,
                jobId: invoiceItems.jobId,
                nominalCodeId: invoiceItems.nominalCodeId,
                description: invoiceItems.description,
                quantity: invoiceItems.quantity,
                unitCost: invoiceItems.unitCost,
                taxAmount: invoiceItems.taxAmount,
                vat: invoiceItems.vat,
                vatType: invoiceItems.vatType,
                totalAmount: invoiceItems.totalAmount,
                // Nominal code details
                nominalCodeTitle: nominalCodes.title,
                nominalCodeNumber: nominalCodes.nominalNumber,
            })
            .from(invoiceItems)
            .leftJoin(nominalCodes, eq(nominalCodes.id, invoiceItems.nominalCodeId))
            .where(eq(invoiceItems.invoiceId, invoiceId));

        const itemsWithNominalCode = items.map(item => ({
            id: item.id,
            jobId: item.jobId,
            nominalCodeId: item.nominalCodeId,
            nominalCode: item.nominalCodeId ? {
                id: item.nominalCodeId,
                title: item.nominalCodeTitle,
                nominalNumber: item.nominalCodeNumber,
            } : null,
            description: item.description,
            quantity: item.quantity,
            unitCost: item.unitCost,
            taxAmount: item.taxAmount,
            vat: item.vat,
            vatType: item.vatType,
            totalAmount: item.totalAmount,
        }));

        // Get payments for this invoice (both succeeded payments and refunds)
        const invoicePayments = await db
            .select({
                id: payments.id,
                amount: payments.amount,
                paymentDate: payments.paymentDate,
                paymentType: payments.paymentType,
                status: payments.status,
                notes: payments.notes,
                createdAt: payments.createdAt,
                updatedAt: payments.updatedAt,
            })
            .from(payments)
            .where(and(
                eq(payments.invoiceId, invoiceId),
                or(
                    eq(payments.status, "succeeded"),
                    eq(payments.status, "refund")
                )
            ))
            .orderBy(payments.paymentDate);

        // Get all job IDs associated with this invoice
        const jobIds = await db
            .select({ jobId: invoiceItems.jobId })
            .from(invoiceItems)
            .where(eq(invoiceItems.invoiceId, invoiceId));

        const uniqueJobIds = [...new Set(jobIds.map(item => item.jobId).filter(Boolean))];

        // Initialize journeys and movements arrays
        let allJourneys: any[] = [];
        let allMovements: any[] = [];

        // Fetch journey and movement data for each job
        if (uniqueJobIds.length > 0) {
            // Get all journeys for these jobs with their collection addresses
            const jobJourneys = await db
                .select({
                    id: journeys.id,
                    jobId: journeys.jobId,
                    flightNumber: journeys.flightNumber,
                    notes: journeys.notes,
                    name: journeys.name,
                    isReturn: journeys.isReturn,
                    collectionAddressId: journeys.collectionAddressId,
                    destinationAddressId: journeys.destinationAddressId,
                    returnCollectionAddressId: journeys.returnCollectionAddressId,
                    returnDestinationAddressId: journeys.returnDestinationAddressId,
                    // Collection address details
                    collectionName: addresses.name,
                    collectionFirstLineAddress: addresses.firstLineAddress,
                    collectionSecondLineAddress: addresses.secondLineAddress,
                    collectionCountry: addresses.country,
                    collectionCounty: addresses.county,
                    collectionPostCode: addresses.postCode,
                    collectionLatitude: addresses.latitude,
                    collectionLongitude: addresses.longitude,
                    collectionDepartureDate: addresses.departureDate,
                    collectionArrivalDate: addresses.arrivalDate,
                    collectionPassengers: addresses.passengers,
                })
                .from(journeys)
                .leftJoin(addresses, eq(addresses.id, journeys.collectionAddressId))
                .where(inArray(journeys.jobId, uniqueJobIds));

            // Get destination addresses in a separate query
            const destinationAddresses = await db
                .select({
                    journeyId: journeys.id,
                    // Destination address details
                    destinationName: addresses.name,
                    destinationFirstLineAddress: addresses.firstLineAddress,
                    destinationSecondLineAddress: addresses.secondLineAddress,
                    destinationCountry: addresses.country,
                    destinationCounty: addresses.county,
                    destinationPostCode: addresses.postCode,
                    destinationLatitude: addresses.latitude,
                    destinationLongitude: addresses.longitude,
                    destinationDepartureDate: addresses.departureDate,
                    destinationArrivalDate: addresses.arrivalDate,
                    destinationPassengers: addresses.passengers,
                })
                .from(journeys)
                .leftJoin(addresses, eq(addresses.id, journeys.destinationAddressId))
                .where(inArray(journeys.jobId, uniqueJobIds));

            // Create a map of destination addresses by journey ID
            const destinationAddressMap = destinationAddresses.reduce((acc, curr) => {
                acc[curr.journeyId] = {
                    name: curr.destinationName,
                    firstLineAddress: curr.destinationFirstLineAddress,
                    secondLineAddress: curr.destinationSecondLineAddress,
                    country: curr.destinationCountry,
                    county: curr.destinationCounty,
                    postCode: curr.destinationPostCode,
                    latitude: curr.destinationLatitude,
                    longitude: curr.destinationLongitude,
                    departureDate: curr.destinationDepartureDate,
                    arrivalDate: curr.destinationArrivalDate,
                    passengers: curr.destinationPassengers,
                };
                return acc;
            }, {} as Record<number, any>);

            // Combine journey data with addresses
            allJourneys = jobJourneys.map(journey => ({
                id: journey.id,
                jobId: journey.jobId,
                flightNumber: journey.flightNumber,
                notes: journey.notes,
                name: journey.name,
                isReturn: journey.isReturn,
                collectionAddressId: journey.collectionAddressId,
                destinationAddressId: journey.destinationAddressId,
                returnCollectionAddressId: journey.returnCollectionAddressId,
                returnDestinationAddressId: journey.returnDestinationAddressId,
                collectionAddress: journey.collectionAddressId ? {
                    id: journey.collectionAddressId,
                    name: journey.collectionName,
                    firstLineAddress: journey.collectionFirstLineAddress,
                    secondLineAddress: journey.collectionSecondLineAddress,
                    country: journey.collectionCountry,
                    county: journey.collectionCounty,
                    postCode: journey.collectionPostCode,
                    latitude: journey.collectionLatitude,
                    longitude: journey.collectionLongitude,
                    departureDate: journey.collectionDepartureDate,
                    arrivalDate: journey.collectionArrivalDate,
                    passengers: journey.collectionPassengers,
                } : null,
                destinationAddress: journey.destinationAddressId ? destinationAddressMap[journey.id] : null,
            }));

            // Get all movements for these jobs with their associated journeys
            const journeyIds = allJourneys.map(journey => journey.id);
            if (journeyIds.length > 0) {
                allMovements = await db
                    .select({
                        id: movements.id,
                        journeyId: movements.journeyId,
                        price: movements.price,
                        vat: movements.vat,
                        vatType: movements.vatType,
                        totalPrice: movements.totalPrice,
                        vehicleTypeId: movements.vehicleTypeId,
                        numberOfDrivers: movements.numberOfDrivers,
                    })
                    .from(movements)
                    .where(inArray(movements.journeyId, journeyIds));
            }
        }

        return formatInvoiceResponse({
            ...invoiceData,
            items: itemsWithNominalCode,
            payments: invoicePayments,
            journeys: allJourneys,
            movements: allMovements
        }, true);
    });
}

// Modified updateInvoice function without transactions
export async function updateInvoice(invoiceId: number, data: UpdateInvoiceInput): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'update', invoiceId, data });

        // Check if invoice exists and belongs to operator
        const existingInvoice = await db
            .select({ id: invoices.id, status: invoices.status })
            .from(invoices)
            .where(
                and(
                    eq(invoices.id, invoiceId),
                    eq(invoices.operatorId, operatorId),
                    isNull(invoices.deletedAt)
                )
            )
            .limit(1);

        if (existingInvoice.length === 0) {
            throw new Error("Invoice not found");
        }

        const invoice = existingInvoice[0];
        if (!invoice) {
            throw new Error("Invoice not found");
        }

        // Cannot update voided invoices
        if (invoice.status === 'Voided') {
            throw new Error("Cannot update voided invoice");
        }

        // Use transaction to ensure atomicity for basic invoice updates
        {
            const tx = db;

            // Get current invoice to find customerId
            const currentInvoice = await tx
                .select({ customerId: invoices.customerId })
                .from(invoices)
                .where(eq(invoices.id, invoiceId))
                .limit(1);

            const customerId = currentInvoice[0]?.customerId;

            // Update customer information if provided
            if (customerId && (data.firstName || data.lastName || data.email || data.phone)) {
                const customerUpdateData: any = {
                    updatedAt: new Date(),
                };

                if (data.firstName !== undefined) customerUpdateData.firstName = data.firstName;
                if (data.lastName !== undefined) customerUpdateData.lastName = data.lastName;
                if (data.email !== undefined) customerUpdateData.email = data.email;
                if (data.phone !== undefined) customerUpdateData.phone = data.phone;

                await tx
                    .update(customers)
                    .set(customerUpdateData)
                    .where(
                        and(
                            eq(customers.id, customerId),
                            eq(customers.operatorId, operatorId)
                        )
                    );
            }

            // Update invoice
            const updateData: any = {
                updatedAt: new Date(),
            };

            if (data.customerId) updateData.customerId = data.customerId;
            if (data.invoiceDate) updateData.invoiceDate = data.invoiceDate;
            if (data.depositDueDate) updateData.depositDueDate = data.depositDueDate;
            if (data.dueDate) updateData.dueDate = data.dueDate;
            if (data.purchaseOrderNumber !== undefined) updateData.purchaseOrderNumber = data.purchaseOrderNumber;
            if (data.type) updateData.type = data.type;
            if (data.requiredDeposit !== undefined) updateData.requiredDeposit = data.requiredDeposit;
            if (data.notes !== undefined) updateData.notes = data.notes;
            if (data.terms !== undefined) updateData.terms = data.terms;
            if (data.status) updateData.status = data.status;

            await tx
                .update(invoices)
                .set(updateData)
                .where(eq(invoices.id, invoiceId));
        }

        // Update items if provided
        if (data.items && data.items.length > 0) {
            // Use transaction to ensure atomicity
            {
                const tx = db;
                // Delete existing items
                await tx
                    .delete(invoiceItems)
                    .where(eq(invoiceItems.invoiceId, invoiceId));

                // Calculate new totals with precise decimal handling
                const processedItems = data.items!.map((item) => {
                    const vatPercentage = parseFloat(item.vat?.toString() || '0');
                    // Frontend sends amounts in cents, so convert to decimal for calculation
                    const unitCostDecimal = fromCents(item.unitCost);
                    const { baseAmount, taxAmount, totalAmount } = calculateInvoiceItemTotals(
                        unitCostDecimal,
                        item.quantity,
                        vatPercentage
                    );

                    return {
                        ...item,
                        taxAmount: toCents(taxAmount),     // Convert to cents for database
                        totalAmount: toCents(totalAmount), // Convert to cents for database
                        baseAmount: toCents(baseAmount),   // Convert to cents for database
                    };
                });

                // Calculate final totals in cents (items are already in cents)
                const totalAmount = processedItems.reduce((sum, item) => sum + item.totalAmount, 0);
                const totalTax = processedItems.reduce((sum, item) => sum + item.taxAmount, 0);

                // Insert new items
                if (processedItems.length > 0) {
                    await tx.insert(invoiceItems).values(
                        processedItems.map((item) => ({
                            invoiceId: invoiceId,
                            jobId: item.jobId,
                            nominalCodeId: item.nominalCodeId,
                            description: item.description,
                            quantity: item.quantity,
                            unitCost: item.unitCost,
                            taxAmount: item.taxAmount,
                            vat: item.vat?.toString() || '0',
                            vatType: item.vatType,
                            totalAmount: item.totalAmount,
                            createdAt: new Date(),
                            updatedAt: new Date(),
                        }))
                    );
                }

                // Get current paid amount to calculate correct due amount
                const currentInvoice = await tx
                    .select({ paidAmount: invoices.paidAmount })
                    .from(invoices)
                    .where(eq(invoices.id, invoiceId))
                    .limit(1);

                const currentPaidAmount = currentInvoice[0]?.paidAmount || 0;

                // Update invoice totals
                await tx
                    .update(invoices)
                    .set({
                        totalAmount,
                        dueAmount: totalAmount - currentPaidAmount,
                        updatedAt: new Date(),
                    })
                    .where(eq(invoices.id, invoiceId));
            }
        }

        // Handle payments and refunds, then update booking status
        const allPaymentData = [
            ...(data.payments || []),
            ...(data.refunds || [])
        ];

        if (allPaymentData.length > 0) {
            {
                const tx = db;
                // Insert new payments and refunds
                await tx.insert(payments).values(
                    allPaymentData.map((p: any) => ({
                        operatorId,
                        invoiceId,
                        amount: p.amount,
                        paymentDate: p.paymentDate || new Date(), // Ensure payment date is always set
                        paymentType: p.paymentType,
                        notes: p.notes,
                        status: p.status || "succeeded", // Use provided status (e.g., "refund") or default to "succeeded"
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    }))
                );

                // Recalculate totals: sum successful payments minus refunds
                const [paymentsRes, refundsRes] = await Promise.all([
                    tx
                        .select({ total: sql<number>`SUM(${payments.amount})` })
                        .from(payments)
                        .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "succeeded")))
                        .limit(1),
                    tx
                        .select({ total: sql<number>`SUM(${payments.amount})` })
                        .from(payments)
                        .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "refund")))
                        .limit(1)
                ]);

                const totalPayments = paymentsRes[0]?.total || 0;
                const totalRefunds = refundsRes[0]?.total || 0;
                const paidAmount = totalPayments - totalRefunds;

                const invoiceDetails = await tx
                    .select({
                        total: invoices.totalAmount,
                        requiredDeposit: invoices.requiredDeposit,
                        depositDueDate: invoices.depositDueDate
                    })
                    .from(invoices)
                    .where(eq(invoices.id, invoiceId))
                    .limit(1);

                const totalAmount = invoiceDetails[0]?.total || 0;
                const requiredDeposit = invoiceDetails[0]?.requiredDeposit || false;

                let status: InvoiceStatus = 'Unpaid';
                if (paidAmount >= totalAmount) {
                    status = Math.abs(paidAmount - totalAmount) <= 1 ? 'Paid' : 'Overpaid';
                } else if (paidAmount > 0) {
                    status = 'Part Paid';
                }

                await tx
                    .update(invoices)
                    .set({
                        paidAmount,
                        dueAmount: totalAmount - paidAmount,
                        status,
                        updatedAt: new Date(),
                    })
                    .where(eq(invoices.id, invoiceId));
            }
        }

        // Call the centralized booking status update function after payments/refunds are added
        if (allPaymentData.length > 0) {
            await updateBookingStatusAfterPayment(invoiceId, operatorId);
        }

        // NOTE: Removed redundant consolidated booking status logic 
        // All booking status updates are now handled by updateBookingStatusAfterPayment function

        // Handle explicit booking status update if provided in data
        if (data.updateBookingStatus && data.newBookingStatus) {
            const jobIds = await db
                .select({ jobId: invoiceItems.jobId })
                .from(invoiceItems)
                .where(eq(invoiceItems.invoiceId, invoiceId));

            const uniqueJobIds = [...new Set(jobIds.map(item => item.jobId).filter(Boolean))];

            if (uniqueJobIds.length > 0) {
                await db
                    .update(jobs)
                    .set({
                        bookingStatus: data.newBookingStatus,
                        statusUpdatedAt: new Date()
                    })
                    .where(
                        and(
                            inArray(jobs.id, uniqueJobIds),
                            eq(jobs.type, 'Booking')
                        )
                    );
            }
        }

        return getInvoiceById(invoiceId);
    });
}

// SOFT DELETE INVOICE
export async function softDeleteInvoice(invoiceId: number): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'soft_delete', invoiceId });

        // Check if invoice exists and belongs to operator
        const existingInvoice = await db
            .select({ id: invoices.id, status: invoices.status })
            .from(invoices)
            .where(
                and(
                    eq(invoices.id, invoiceId),
                    eq(invoices.operatorId, operatorId),
                    isNull(invoices.deletedAt)
                )
            )
            .limit(1);

        if (existingInvoice.length === 0) {
            throw new Error("Invoice not found");
        }

        const invoice = existingInvoice[0];
        if (!invoice) {
            throw new Error("Invoice not found");
        }

        // Cannot delete paid invoices
        if (invoice.status === 'Paid' || invoice.status === 'Part Paid') {
            throw new Error("Cannot delete paid invoice");
        }

        // Soft delete
        await db
            .update(invoices)
            .set({
                deletedAt: new Date(),
                updatedAt: new Date(),
            })
            .where(eq(invoices.id, invoiceId));

        return { success: true, message: "Invoice deleted successfully" };
    });
}

// HARD DELETE INVOICE
export async function deleteInvoice(invoiceId: number): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'hard_delete', invoiceId });

        // Check if invoice exists and belongs to operator
        const existingInvoice = await db
            .select({ id: invoices.id, status: invoices.status })
            .from(invoices)
            .where(
                and(
                    eq(invoices.id, invoiceId),
                    eq(invoices.operatorId, operatorId)
                )
            )
            .limit(1);

        if (existingInvoice.length === 0) {
            throw new Error("Invoice not found");
        }

        const invoice = existingInvoice[0];
        if (!invoice) {
            throw new Error("Invoice not found");
        }

        // Cannot delete paid invoices
        if (invoice.status === 'Paid' || invoice.status === 'Part Paid') {
            throw new Error("Cannot delete paid invoice");
        }

        // Delete invoice items first (cascade should handle this, but explicit is better)
        await db
            .delete(invoiceItems)
            .where(eq(invoiceItems.invoiceId, invoiceId));

        // Delete invoice
        await db
            .delete(invoices)
            .where(eq(invoices.id, invoiceId));

        return { success: true, message: "Invoice permanently deleted" };
    });
}

// VOID INVOICE
export async function voidInvoice(invoiceId: number): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'void', invoiceId });

        // Check if invoice exists and belongs to operator, and get payment information
        const existingInvoice = await db
            .select({
                id: invoices.id,
                status: invoices.status,
                paidAmount: invoices.paidAmount,
                invoiceNumber: invoices.invoiceNumber
            })
            .from(invoices)
            .where(
                and(
                    eq(invoices.id, invoiceId),
                    eq(invoices.operatorId, operatorId),
                    isNull(invoices.deletedAt)
                )
            )
            .limit(1);

        if (existingInvoice.length === 0) {
            throw new Error("Invoice not found");
        }

        const invoice = existingInvoice[0];
        if (!invoice) {
            throw new Error("Invoice not found");
        }

        if (invoice.status === 'Voided') {
            throw new Error("Invoice is already voided");
        }

        // Check for payments - get actual payment records
        const invoicePayments = await db
            .select()
            .from(payments)
            .where(eq(payments.invoiceId, invoiceId));

        const totalPaidAmount = invoicePayments.reduce((sum: number, payment: any) => sum + (payment.amount || 0), 0);

        // If there are payments, we'll still allow voiding but will mark payments appropriately
        if (totalPaidAmount > 0) {
            console.warn(`Voiding invoice ${invoice.invoiceNumber || invoiceId} with £${totalPaidAmount / 100} in payments`);

            // Update payment statuses to indicate refund required
            if (invoicePayments.length > 0) {
                const paymentIds = invoicePayments.map((p: any) => p.id);
                await db
                    .update(payments)
                    .set({
                        notes: sql`CONCAT(COALESCE(${payments.notes}, ''), ' | REFUND REQUIRED - Invoice voided')`,
                        updatedAt: new Date(),
                    })
                    .where(inArray(payments.id, paymentIds));
            }
        }

        // Void invoice
        await db
            .update(invoices)
            .set({
                status: 'Voided',
                updatedAt: new Date(),
            })
            .where(eq(invoices.id, invoiceId));

        // Update booking status when invoice is voided
        await updateBookingStatusOnInvoiceVoid(invoiceId, operatorId, totalPaidAmount > 0);

        // Log the void action for audit trail
        logSecurityEvent('INVOICE_VOIDED', {
            operatorId,
            invoiceId,
            hadPayments: totalPaidAmount > 0,
            totalPaidAmount: totalPaidAmount
        });

        return getInvoiceById(invoiceId);
    });
}

export async function getPublicInvoices(operator_id: string): Promise<any> {
    if (operator_id) {
        logSecurityEvent('INVOICE_ACCESS', { operator_id, action: 'full_list' });
    }

    try {
        // Get invoices with customer and business info
        const invoicesList = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                customerId: invoices.customerId,
                invoiceDate: invoices.invoiceDate,
                dueDate: invoices.dueDate,
                purchaseOrderNumber: invoices.purchaseOrderNumber,
                type: invoices.type,
                totalAmount: invoices.totalAmount,
                dueAmount: invoices.dueAmount,
                paidAmount: invoices.paidAmount,
                requiredDeposit: invoices.requiredDeposit,
                status: invoices.status,
                notes: invoices.notes,
                terms: invoices.terms,
                createdAt: invoices.createdAt,
                updatedAt: invoices.updatedAt,
                // Customer details
                customerFirstName: customers.firstName,
                customerLastName: customers.lastName,
                customerEmail: customers.email,
                customerPhone: customers.phone,
                customerAddressLine1: customers.addressLine1,
                customerAddressLine2: customers.addressLine2,
                customerCity: customers.city,
                customerPostcode: customers.postcode,
                customerCountry: customers.country,
                customerNotes: customers.notes,
                customerStatus: customers.status,
                // Business details
                businessId: businesses.id,
                businessName: businesses.name,
                businessEmail: businesses.email,
                businessPhone: businesses.phone,
                businessAddressLine1: businesses.addressLine1,
                businessAddressLine2: businesses.addressLine2,
                businessCity: businesses.city,
                businessPostcode: businesses.postcode,
                businessCountry: businesses.country,
                businessPaymentTerms: businesses.paymentTerms,
                businessStatus: businesses.status,
                businessQuotes: businesses.quotes,
                businessInvoices: businesses.invoices,
                businessBookings: businesses.bookings,
            })
            .from(invoices)
            .innerJoin(customers, eq(customers.id, invoices.customerId))
            .leftJoin(businesses, eq(businesses.id, customers.businessId))
            .where(and(
                eq(invoices.operatorId, operator_id),
                isNull(invoices.deletedAt)
            ))
            .orderBy(desc(invoices.createdAt));

        // Get items for all invoices
        const invoicesWithItems: any[] = invoicesList.map(invoice => ({ ...invoice, items: [] }));

        if (invoicesList.length > 0) {
            const invoiceIds = invoicesList.map(invoice => invoice.id);

            // Single query to get all items with nominal code details
            const itemsWithNominalCodes = await db
                .select({
                    invoiceId: invoiceItems.invoiceId,
                    id: invoiceItems.id,
                    jobId: invoiceItems.jobId,
                    nominalCodeId: invoiceItems.nominalCodeId,
                    description: invoiceItems.description,
                    quantity: invoiceItems.quantity,
                    unitCost: invoiceItems.unitCost,
                    taxAmount: invoiceItems.taxAmount,
                    vat: invoiceItems.vat,
                    vatType: invoiceItems.vatType,
                    totalAmount: invoiceItems.totalAmount,
                    // Nominal code details
                    nominalCodeTitle: nominalCodes.title,
                    nominalCodeNumber: nominalCodes.nominalNumber,
                })
                .from(invoiceItems)
                .leftJoin(nominalCodes, eq(nominalCodes.id, invoiceItems.nominalCodeId))
                .where(inArray(invoiceItems.invoiceId, invoiceIds))
                .orderBy(invoiceItems.invoiceId, invoiceItems.id);

            // Group items by invoice ID
            const itemsByInvoiceId: Record<number, any[]> = {};

            itemsWithNominalCodes.forEach(item => {
                if (!itemsByInvoiceId[item.invoiceId]) {
                    itemsByInvoiceId[item.invoiceId] = [];
                }

                itemsByInvoiceId[item.invoiceId]!.push({
                    id: item.id,
                    jobId: item.jobId,
                    nominalCodeId: item.nominalCodeId,
                    nominalCode: item.nominalCodeId ? {
                        id: item.nominalCodeId,
                        title: item.nominalCodeTitle || null,
                        nominalNumber: item.nominalCodeNumber || null,
                    } : null,
                    description: item.description,
                    quantity: item.quantity,
                    unitCost: item.unitCost,
                    taxAmount: item.taxAmount,
                    vat: item.vat,
                    vatType: item.vatType,
                    totalAmount: item.totalAmount,
                });
            });

            // Attach items to invoices
            invoicesWithItems.forEach((invoice) => {
                invoice.items = itemsByInvoiceId[invoice.id] || [];
            });
        }

        return {
            invoices: invoicesWithItems.map(invoice => formatInvoiceResponse(invoice, true))
        };

    } catch (error) {
        throw new Error(`Failed to fetch invoices: ${(error as Error).message || 'Unknown error'}`);
    }
}

// Check if job already has an active invoice
export async function checkInvoiceExistsForJob(jobId: number): Promise<{ exists: boolean; invoiceId?: number }> {
    const result = await withFailSafeObject(async (operatorId) => {
        logSecurityEvent("INVOICE_CHECK", {
            operatorId,
            action: "checkInvoiceExistsForJob",
            jobId,
        });

        const activeInvoice = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                status: invoices.status
            })
            .from(invoices)
            .innerJoin(invoiceItems, eq(invoiceItems.invoiceId, invoices.id))
            .where(
                and(
                    eq(invoiceItems.jobId, jobId),
                    eq(invoices.operatorId, operatorId),
                    sql`${invoices.status} != 'Voided'`,
                    isNull(invoices.deletedAt)
                )
            )
            .limit(1);

        if (activeInvoice.length > 0) {
            return {
                exists: true,
                invoiceId: activeInvoice[0]!.id
            };
        }

        return { exists: false };
    });

    // Handle null case from withFailSafeObject
    return result || { exists: false };
}

// GET INVOICE STATISTICS
export async function getInvoiceStats(): Promise<InvoiceStats> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INVOICE_ACCESS', { operatorId, action: 'stats' });

        try {
            const now = new Date();

            // Get all invoices for statistics (excluding deleted ones)
            const allInvoices = await db
                .select({
                    id: invoices.id,
                    status: invoices.status,
                    totalAmount: invoices.totalAmount,
                    dueAmount: invoices.dueAmount,
                    paidAmount: invoices.paidAmount,
                    dueDate: invoices.dueDate,
                    requiredDeposit: invoices.requiredDeposit,
                    createdAt: invoices.createdAt,
                })
                .from(invoices)
                .where(
                    and(
                        eq(invoices.operatorId, operatorId),
                        isNull(invoices.deletedAt)
                    )
                );

            // Initialize stats
            const stats: InvoiceStats = {
                totalCount: 0,
                totalValue: 0,
                paidCount: 0,
                paidValue: 0,
                unpaidCount: 0,
                unpaidValue: 0,
                partPaidCount: 0,
                partPaidValue: 0,
                overdueCount: 0,
                overdueValue: 0,
                depositOverdueCount: 0,
                depositOverdueValue: 0,
                voidedCount: 0,
                voidedValue: 0,
            };

            // Calculate statistics
            allInvoices.forEach(invoice => {
                const totalAmount = fromCents(invoice.totalAmount);
                const dueAmount = fromCents(invoice.dueAmount);

                stats.totalCount++;
                stats.totalValue += totalAmount;

                switch (invoice.status) {
                    case 'Paid':
                        stats.paidCount++;
                        stats.paidValue += totalAmount;
                        break;
                    case 'Unpaid':
                        stats.unpaidCount++;
                        stats.unpaidValue += totalAmount;
                        // Check if overdue
                        if (invoice.dueDate && new Date(invoice.dueDate) < now) {
                            stats.overdueCount++;
                            stats.overdueValue += dueAmount;
                        }
                        // Check if deposit overdue
                        if (invoice.requiredDeposit && invoice.dueDate && new Date(invoice.dueDate) < now) {
                            stats.depositOverdueCount++;
                            stats.depositOverdueValue += dueAmount;
                        }
                        break;
                    case 'Part Paid':
                        stats.partPaidCount++;
                        stats.partPaidValue += totalAmount;
                        // Check if overdue
                        if (invoice.dueDate && new Date(invoice.dueDate) < now) {
                            stats.overdueCount++;
                            stats.overdueValue += dueAmount;
                        }
                        break;
                    case 'Voided':
                        stats.voidedCount++;
                        stats.voidedValue += totalAmount;
                        break;
                    default:
                        // Handle other statuses as unpaid for counting purposes
                        stats.unpaidCount++;
                        stats.unpaidValue += totalAmount;
                        break;
                }
            });

            return stats;
        } catch (error) {
            throw new Error(`Failed to fetch invoice statistics: ${(error as Error).message || 'Unknown error'}`);
        }
    }) as Promise<InvoiceStats>;
}

// Get invoices for a specific job
export async function getInvoicesForJob(jobId: number): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("INVOICE_ACCESS", {
            operatorId,
            action: "getInvoicesForJob",
            jobId,
        });

        const jobInvoices = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                invoiceDate: invoices.invoiceDate,
                dueDate: invoices.dueDate,
                totalAmount: invoices.totalAmount,
                dueAmount: invoices.dueAmount,
                paidAmount: invoices.paidAmount,
                status: invoices.status,
                type: invoices.type,
                sentAt: invoices.sentAt,
                createdAt: invoices.createdAt,
            })
            .from(invoices)
            .innerJoin(invoiceItems, eq(invoiceItems.invoiceId, invoices.id))
            .where(
                and(
                    eq(invoiceItems.jobId, jobId),
                    eq(invoices.operatorId, operatorId),
                    isNull(invoices.deletedAt)
                )
            )
            .groupBy(invoices.id)
            .orderBy(desc(invoices.createdAt));

        // Get items for each invoice
        const invoicesWithItems = await Promise.all(
            jobInvoices.map(async (invoice) => {
                const items = await db
                    .select()
                    .from(invoiceItems)
                    .where(eq(invoiceItems.invoiceId, invoice.id));

                const invoicePayments = await db
                    .select()
                    .from(payments)
                    .where(eq(payments.invoiceId, invoice.id))
                    .orderBy(desc(payments.createdAt));

                return {
                    ...invoice,
                    items,
                    payments: invoicePayments,
                };
            })
        );

        return invoicesWithItems;
    });
}