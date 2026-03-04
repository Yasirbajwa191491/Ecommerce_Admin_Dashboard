"use server";

import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { businesses } from "~/db/schema/business-schema";
import { customers } from "~/db/schema/customer-schema";
import { invoiceItems, invoices } from "~/db/schema/invoice-schema";
import { jobs } from "~/db/schema/jobs-schema";
import { operatorSetting } from "~/db/schema/operator-settings-schema";
import { payments } from "~/db/schema/payment-schema";
import { withFailSafeObject } from "~/lib/utils/security-helpers";

// === BOOKING STATUS VERIFICATION (for testing) ===
/**
 * Verify booking confirmation logic for a customer
 * @param customerId The customer ID
 * @param operatorId The operator ID
 */
export async function verifyCustomerBookingLogic(customerId: string, operatorId: string) {
    try {
        // Get customer details
        const customerData = await db
            .select({
                id: customers.id,
                firstName: customers.firstName,
                lastName: customers.lastName,
                businessId: customers.businessId
            })
            .from(customers)
            .where(and(eq(customers.id, customerId), eq(customers.operatorId, operatorId)))
            .limit(1);

        if (!customerData[0]) {
            return { success: false, error: "Customer not found" };
        }

        const customer = customerData[0];
        const hasBusiness = !!customer.businessId;

        let customerType = "Type 1: Normal Customer";
        let expectedFlow = "Accept → Provisional → Invoice → Payment → Confirmed";
        let canSendEmailWithoutInvoice = false;
        let confirmedOnInvoiceCreation = false;

        if (hasBusiness) {
            const businessData = await db
                .select({
                    paymentTerms: businesses.paymentTerms,
                    groupedInvoice: businesses.groupedInvoice
                })
                .from(businesses)
                .where(eq(businesses.id, customer.businessId!))
                .limit(1);

            const isCreditCustomer = businessData[0]?.paymentTerms === true;
            const hasGroupedInvoice = businessData[0]?.groupedInvoice === true;

            if (isCreditCustomer && hasGroupedInvoice) {
                customerType = "Type 4: Business + Credit + Grouped Invoice";
                expectedFlow = "Accept → Confirmed (immediate)";
                canSendEmailWithoutInvoice = true;
                confirmedOnInvoiceCreation = false; // Already confirmed on accept
            } else if (isCreditCustomer) {
                customerType = "Type 3: Business + Credit";
                expectedFlow = "Accept → Provisional → Invoice → Confirmed";
                canSendEmailWithoutInvoice = false;
                confirmedOnInvoiceCreation = true;
            } else {
                customerType = "Type 2: Business (No Credit)";
                expectedFlow = "Accept → Provisional → Invoice → Payment → Confirmed";
                canSendEmailWithoutInvoice = false;
                confirmedOnInvoiceCreation = false;
            }
        }

        return {
            success: true,
            customer: {
                id: customer.id,
                name: `${customer.firstName} ${customer.lastName}`,
                businessId: customer.businessId
            },
            customerType,
            expectedFlow,
            canSendEmailWithoutInvoice,
            confirmedOnInvoiceCreation,
            businessDetails: hasBusiness ? {
                paymentTerms: businessData?.[0]?.paymentTerms,
                groupedInvoice: businessData?.[0]?.groupedInvoice
            } : null
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to verify customer logic"
        };
    }
}

// === BOOKING STATUS WORKFLOW ===
// 
// NEW INVOICE-FIRST WORKFLOW WITH GROUPED INVOICE SUPPORT:
// 1. New booking → Accept → Status depends on customer type:
//    a) GROUPED INVOICE customers (credit + grouped invoice enabled): → "Confirmed" immediately (no invoice required)
//    b) All other customers: → "Provisional" first
// 2. For GROUPED INVOICE customers: Emails sent immediately upon confirmation
// 3. For CREDIT customers (non-grouped): Provisional → Invoice Created → Confirmed (no payment required)
// 4. For NON-CREDIT customers: Provisional → Invoice Created → Provisional (awaiting payment) → Confirmed after:
//    - If deposit is ON: Deposit amount is paid
//    - If deposit is OFF: Full amount is paid
//    - CRITICAL: Cannot bypass invoice creation - confirmation emails only sent AFTER invoice exists
// 
// This ensures:
// - Grouped invoice customers get immediate confirmation (grouped billing later)
// - ALL other customers MUST have an invoice created before any confirmation emails
// - Non-credit customers require payment before confirmation (deposit if ON, full payment if deposit OFF)
// - STRICT invoice-first workflow prevents premature confirmation emails
// - Confirmed jobs are only for customers who have either:
//   * Grouped invoice enabled (immediate confirmation), OR
//   * Credit terms with invoice created, OR  
//   * Made required deposit payment (for non-credit customers)

// === Booking Status Update Logic ===

/**
 * Update booking status based on payment completion
 * @param invoiceId The invoice ID
 * @param operatorId The operator ID
 */
export async function updateBookingStatusAfterPayment(invoiceId: number, operatorId: string) {
    try {
        // IMPORTANT: This function enforces the invoice-first workflow
        // Non-credit customers can only get confirmed AFTER an invoice is created
        // and payment is made (deposit if ON, full payment if deposit OFF). 
        // This prevents confirmation emails being sent for bookings without proper invoicing.

        // Get invoice details
        const invoiceData = await db
            .select({
                id: invoices.id,
                customerId: invoices.customerId,
                totalAmount: invoices.totalAmount,
                paidAmount: invoices.paidAmount,
                dueAmount: invoices.dueAmount,
                requiredDeposit: invoices.requiredDeposit
            })
            .from(invoices)
            .where(eq(invoices.id, invoiceId))
            .limit(1);

        if (!invoiceData[0]) {
            return {
                success: false,
                error: "Invoice not found - cannot confirm booking without valid invoice (invoice-first workflow)"
            };
        }

        const invoice = invoiceData[0];

        // Get customer details to check if they have a business
        const customerData = await db
            .select({
                id: customers.id,
                businessId: customers.businessId
            })
            .from(customers)
            .where(eq(customers.id, invoice.customerId))
            .limit(1);

        if (!customerData[0]) {
            return { success: false, error: "Customer not found" };
        }

        const customer = customerData[0];
        const hasBusiness = !!customer.businessId;

        // Get jobs that are specifically related to this invoice
        const jobsData = await db
            .select({
                id: jobs.id,
                type: jobs.type,
                bookingStatus: jobs.bookingStatus,
                totalPrice: jobs.totalPrice
            })
            .from(jobs)
            .innerJoin(invoiceItems, eq(invoiceItems.jobId, jobs.id))
            .where(and(
                eq(invoiceItems.invoiceId, invoiceId),
                eq(jobs.operatorId, operatorId)
            ));

        // Calculate total paid amount for this invoice
        const paymentsData = await db
            .select({ amount: payments.amount })
            .from(payments)
            .where(and(
                eq(payments.invoiceId, invoiceId),
                eq(payments.status, "succeeded" as any)
            ));

        const totalPaid = paymentsData.reduce((sum, p) => sum + p.amount, 0);
        const isFullyPaid = totalPaid >= invoice.totalAmount;

        // Calculate if deposit requirement is met
        let hasPaidDeposit = false;
        if (invoice.requiredDeposit) {
            // Get operator settings to check deposit amount and currency
            const operatorSettings = await db
                .select({
                    depositType: operatorSetting.depositType,
                    depositFixedAmount: operatorSetting.depositFixedAmount,
                    depositPercentage: operatorSetting.depositPercentage,
                    currency: operator.currency
                })
                .from(operatorSetting)
                .innerJoin(operator, eq(operatorSetting.operatorId, operator.id))
                .where(eq(operatorSetting.operatorId, operatorId))
                .limit(1);

            if (operatorSettings[0]) {
                const settings = operatorSettings[0];
                let requiredDepositAmount = 0;

                if (settings.depositType === 'Fixed' && settings.depositFixedAmount) {
                    // Convert decimal to number and then to smallest currency unit
                    const fixedAmount = parseFloat(settings.depositFixedAmount.toString());
                    requiredDepositAmount = fixedAmount * 100; // Convert to smallest currency unit (pence, cents, etc.)
                } else if (settings.depositType === 'Percentage' && settings.depositPercentage) {
                    // Convert decimal to number and calculate percentage
                    // NOTE: invoice.totalAmount is already in smallest currency units (cents/pence)
                    // so we need to convert to decimal first, then calculate percentage, then back to cents
                    const percentageValue = parseFloat(settings.depositPercentage.toString());
                    const totalAmountInDecimal = invoice.totalAmount / 100; // Convert cents to decimal
                    const depositInDecimal = (totalAmountInDecimal * percentageValue) / 100; // Calculate percentage
                    requiredDepositAmount = Math.round(depositInDecimal * 100); // Convert back to cents
                }

                // Debug logging for deposit calculation
                console.log(`🔍 Deposit Calculation Debug:`, {
                    depositType: settings.depositType,
                    invoiceTotalAmount: invoice.totalAmount, // in cents
                    totalPaid,
                    requiredDepositAmount,
                    hasPaidEnough: totalPaid >= requiredDepositAmount,
                    depositSettings: {
                        depositFixedAmount: settings.depositFixedAmount,
                        depositPercentage: settings.depositPercentage
                    }
                });

                hasPaidDeposit = totalPaid >= requiredDepositAmount;
            } else {
                // Fallback: if no settings found, consider any payment as deposit
                hasPaidDeposit = totalPaid > 0;
            }
        }

        // Debug logging for booking status decision
        console.log(`🎯 Booking Status Decision Debug:`, {
            invoiceId,
            requiredDeposit: invoice.requiredDeposit,
            hasPaidDeposit,
            isFullyPaid,
            totalPaid,
            depositCondition: invoice.requiredDeposit && hasPaidDeposit,
            fullPaymentCondition: !invoice.requiredDeposit && isFullyPaid,
            willConfirm: (invoice.requiredDeposit && hasPaidDeposit) || (!invoice.requiredDeposit && isFullyPaid)
        });

        // Update booking status for each job
        // NOTE: Only jobs that have an invoice (via invoiceItems join) can reach this point
        // This enforces the invoice-first workflow for all non-grouped-invoice customers
        let updatedJobs = 0;
        for (const job of jobsData) {
            // Update both Quote and Booking job types
            if (job.type !== "Quote" && job.type !== "Booking") continue;

            let shouldUpdate = false;
            let newStatus: "Confirmed" | "Provisional" = "Provisional";

            // Get business details to check if it's a credit customer
            let isCreditCustomer = false;
            let hasGroupedInvoice = false;
            if (hasBusiness) {
                const businessData = await db
                    .select({
                        paymentTerms: businesses.paymentTerms,
                        groupedInvoice: businesses.groupedInvoice
                    })
                    .from(businesses)
                    .where(eq(businesses.id, customer.businessId!))
                    .limit(1);

                isCreditCustomer = businessData[0]?.paymentTerms === true;
                hasGroupedInvoice = businessData[0]?.groupedInvoice === true;
            }

            // Logic 1: Credit customer - update to Confirmed (no payment required)
            if (isCreditCustomer) {
                shouldUpdate = true;
                newStatus = "Confirmed";
            }
            // Logic 2: Non-credit customer - update based on payment requirements
            else {
                // CRITICAL: Non-credit customers can only be confirmed if:
                // 1. An invoice exists (guaranteed by this function being called with invoiceId)
                // 2. Either:
                //    a) Deposit is required AND deposit amount has been paid, OR
                //    b) Deposit is NOT required AND full payment has been made
                // 
                // This ensures that normal customers or businesses without grouped invoice
                // cannot get confirmation emails without having an invoice created first
                if ((invoice.requiredDeposit && hasPaidDeposit) || (!invoice.requiredDeposit && isFullyPaid)) {
                    shouldUpdate = true;
                    newStatus = "Confirmed";
                }
                // Note: This maintains the invoice-first workflow while allowing confirmation
                // when deposit is disabled but full payment is made
            }

            if (shouldUpdate && job.bookingStatus !== newStatus) {
                await db.update(jobs)
                    .set({
                        bookingStatus: newStatus,
                        statusUpdatedAt: new Date()
                    })
                    .where(eq(jobs.id, job.id));

                updatedJobs++;
            }
        }

        return {
            success: true,
            updatedJobs,
            customerHasBusiness: hasBusiness,
            isCreditCustomer: customer.businessId ?
                (await db.select({ paymentTerms: businesses.paymentTerms }).from(businesses).where(eq(businesses.id, customer.businessId)).limit(1))[0]?.paymentTerms === true : false,
            totalPaid,
            isFullyPaid,
            hasPaidDeposit
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to update booking status"
        };
    }
}

/**
 * Update booking status on invoice creation
 * @param invoiceId The invoice ID
 * @param operatorId The operator ID
 */
export async function updateBookingStatusOnInvoiceCreation(invoiceId: number, operatorId: string) {
    try {
        // Get invoice details including requiredDeposit
        const invoiceData = await db
            .select({
                id: invoices.id,
                customerId: invoices.customerId,
                requiredDeposit: invoices.requiredDeposit
            })
            .from(invoices)
            .where(eq(invoices.id, invoiceId))
            .limit(1);

        if (!invoiceData[0]) {
            return { success: false, error: "Invoice not found" };
        }

        const invoice = invoiceData[0];

        // Get customer details to check if they have a business
        const customerData = await db
            .select({
                id: customers.id,
                businessId: customers.businessId
            })
            .from(customers)
            .where(eq(customers.id, invoice.customerId))
            .limit(1);

        if (!customerData[0]) {
            return { success: false, error: "Customer not found" };
        }

        const customer = customerData[0];
        const hasBusiness = !!customer.businessId;

        // Get business details to determine customer type
        let isCreditCustomer = false;
        let hasGroupedInvoice = false;
        if (hasBusiness) {
            const businessData = await db
                .select({
                    paymentTerms: businesses.paymentTerms,
                    groupedInvoice: businesses.groupedInvoice
                })
                .from(businesses)
                .where(eq(businesses.id, customer.businessId!))
                .limit(1);

            isCreditCustomer = businessData[0]?.paymentTerms === true;
            hasGroupedInvoice = businessData[0]?.groupedInvoice === true;
        }

        // Determine customer type and confirmation logic based on documentation:
        // Type 1: Normal Customer (no business) → Provisional → Invoice → Payment → Confirmed
        // Type 2: Business (no credit) → Provisional → Invoice → Payment → Confirmed  
        // Type 3: Business + Credit → Provisional → Invoice → Confirmed (no payment required)
        // Type 4: Business + Credit + Grouped → Confirmed immediately (handled in convertQuoteToBooking)

        // Type 3: Credit customers (without grouped invoice) get confirmed on invoice creation
        if (isCreditCustomer && !hasGroupedInvoice) {
            const jobsData = await db
                .select({
                    id: jobs.id,
                    type: jobs.type,
                    bookingStatus: jobs.bookingStatus
                })
                .from(jobs)
                .innerJoin(invoiceItems, eq(invoiceItems.jobId, jobs.id))
                .where(and(
                    eq(invoiceItems.invoiceId, invoiceId),
                    eq(jobs.operatorId, operatorId),
                    sql`${jobs.type} IN ('Quote', 'Booking')`
                ));

            let updatedJobs = 0;
            for (const job of jobsData) {
                if (job.bookingStatus !== "Confirmed") {
                    await db.update(jobs)
                        .set({
                            bookingStatus: "Confirmed",
                            statusUpdatedAt: new Date()
                        })
                        .where(eq(jobs.id, job.id));

                    updatedJobs++;
                }
            }

            return {
                success: true,
                updatedJobs,
                customerHasBusiness: hasBusiness,
                isCreditCustomer,
                hasGroupedInvoice,
                requiredDeposit: invoice.requiredDeposit,
                reason: "Type 3: Credit customer - confirmed on invoice creation"
            };
        }

        // Types 1 & 2: Normal customers and business customers (without credit) 
        // must make payment before confirmation
        return {
            success: true,
            updatedJobs: 0,
            customerHasBusiness: hasBusiness,
            isCreditCustomer,
            hasGroupedInvoice,
            requiredDeposit: invoice.requiredDeposit,
            reason: hasBusiness
                ? "Type 2: Business customer without credit - awaiting payment"
                : "Type 1: Normal customer - awaiting payment"
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to update booking status"
        };
    }
}

/**
 * Update booking status when an invoice is voided
 * @param invoiceId The voided invoice ID
 * @param operatorId The operator ID
 * @param hadPayments Whether the voided invoice had payments
 */
export async function updateBookingStatusOnInvoiceVoid(
    invoiceId: number, 
    operatorId: string, 
    hadPayments: boolean
) {
    try {
        // Get invoice details and associated jobs
        const invoiceData = await db
            .select({
                customerId: invoices.customerId,
                totalAmount: invoices.totalAmount,
                requiredDeposit: invoices.requiredDeposit
            })
            .from(invoices)
            .where(and(eq(invoices.id, invoiceId), eq(invoices.operatorId, operatorId)))
            .limit(1);

        if (!invoiceData.length) {
            return { success: false, error: "Invoice not found" };
        }

        const invoice = invoiceData[0];
        if (!invoice) {
            return { success: false, error: "Invoice not found" };
        }

        // Get customer and business information to determine customer type
        const customerBusinessData = await db
            .select({
                customerId: customers.id,
                businessId: customers.businessId,
                paymentTerms: businesses.paymentTerms,
                groupedInvoice: businesses.groupedInvoice
            })
            .from(customers)
            .leftJoin(businesses, eq(customers.businessId, businesses.id))
            .where(and(eq(customers.id, invoice.customerId), eq(customers.operatorId, operatorId)))
            .limit(1);

        if (!customerBusinessData.length) {
            return { success: false, error: "Customer not found" };
        }

        const customerData = customerBusinessData[0];
        if (!customerData) {
            return { success: false, error: "Customer not found" };
        }

        // Determine customer type based on business configuration
        const hasBusiness = customerData.businessId !== null;
        const isCreditCustomer = hasBusiness && customerData.paymentTerms === true;
        const hasGroupedInvoice = hasBusiness && customerData.groupedInvoice === true;

        // Get jobs associated with the voided invoice
        const jobsData = await db
            .select({
                id: jobs.id,
                type: jobs.type,
                bookingStatus: jobs.bookingStatus
            })
            .from(jobs)
            .innerJoin(invoiceItems, eq(invoiceItems.jobId, jobs.id))
            .where(and(
                eq(invoiceItems.invoiceId, invoiceId),
                eq(jobs.operatorId, operatorId),
                eq(jobs.type, 'Booking')
            ));

        if (jobsData.length === 0) {
            return { success: true, updatedJobs: 0, reason: "No booking jobs found for this invoice" };
        }

        // Determine if booking status should be reverted based on customer type
        let shouldRevertToProvisional = false;
        let reason = "";

        // Type 4: Business + Credit + Grouped Invoice customers should remain confirmed
        if (isCreditCustomer && hasGroupedInvoice) {
            shouldRevertToProvisional = false;
            reason = "Type 4: Grouped invoice customer - remains confirmed regardless of invoice status";
        }
        // Type 3: Business + Credit customers - check if other active invoices exist
        else if (isCreditCustomer && !hasGroupedInvoice) {
            // Check if there are other active invoices for jobs associated with this customer
            const otherActiveInvoices = await db
                .select({ id: invoices.id })
                .from(invoices)
                .innerJoin(invoiceItems, eq(invoiceItems.invoiceId, invoices.id))
                .innerJoin(jobs, eq(jobs.id, invoiceItems.jobId))
                .where(and(
                    eq(jobs.customerId, invoice.customerId),
                    eq(jobs.operatorId, operatorId),
                    eq(jobs.type, 'Booking'),
                    eq(jobs.bookingStatus, 'Confirmed'),
                    ne(invoices.id, invoiceId),
                    ne(invoices.status, 'Voided'),
                    isNull(invoices.deletedAt)
                ))
                .limit(1);

            if (otherActiveInvoices.length > 0) {
                shouldRevertToProvisional = false;
                reason = "Type 3: Credit customer with other active invoices - remains confirmed";
            } else {
                shouldRevertToProvisional = true;
                reason = "Type 3: Credit customer with no other active invoices - reverted to provisional";
            }
        }
        // Types 1 & 2: Normal customers and business customers without credit
        else {
            // These customers require payment for confirmation, so voiding invoice should revert status
            shouldRevertToProvisional = true;
            reason = hadPayments 
                ? "Type 1/2: Paid invoice voided - reverted to provisional (payment no longer valid)"
                : "Type 1/2: Unpaid invoice voided - reverted to provisional";
        }

        let updatedJobs = 0;
        
        if (shouldRevertToProvisional) {
            for (const job of jobsData) {
                if (job.bookingStatus === "Confirmed") {
                    await db.update(jobs)
                        .set({
                            bookingStatus: "Provisional",
                            statusUpdatedAt: new Date()
                        })
                        .where(eq(jobs.id, job.id));

                    updatedJobs++;
                }
            }
        }

        return {
            success: true,
            updatedJobs,
            customerHasBusiness: hasBusiness,
            isCreditCustomer,
            hasGroupedInvoice,
            hadPayments,
            shouldRevertToProvisional,
            reason
        };

    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to update booking status on invoice void"
        };
    }
}

/**
 * Recheck and update booking status based on current invoice and payment state
 * This is used to correct stale booking statuses for existing bookings
 * @param jobId The job ID to recheck
 */
export async function recheckBookingStatus(jobId: number): Promise<{
    success: boolean;
    updated: boolean;
    currentStatus?: string;
    newStatus?: string;
    reason?: string;
    error?: string;
}> {
    return withFailSafeObject(async (operatorId: string) => {
        try {
            // Get job details
            const jobData = await db
                .select({
                    id: jobs.id,
                    type: jobs.type,
                    bookingStatus: jobs.bookingStatus,
                    customerId: jobs.customerId
                })
                .from(jobs)
                .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
                .limit(1);

            if (!jobData.length || jobData[0]?.type !== 'Booking') {
                return { success: false, updated: false, error: "Booking not found" };
            }

            const job = jobData[0];
            if (!job) {
                return { success: false, updated: false, error: "Booking not found" };
            }

            const currentStatus = job.bookingStatus;

            // Get customer and business information
            const customerData = await db
                .select({
                    customerId: customers.id,
                    businessId: customers.businessId,
                    paymentTerms: businesses.paymentTerms,
                    groupedInvoice: businesses.groupedInvoice
                })
                .from(customers)
                .leftJoin(businesses, eq(customers.businessId, businesses.id))
                .where(and(eq(customers.id, job.customerId), eq(customers.operatorId, operatorId)))
                .limit(1);

            if (!customerData.length) {
                return { success: false, updated: false, error: "Customer not found" };
            }

            const customer = customerData[0];
            if (!customer) {
                return { success: false, updated: false, error: "Customer not found" };
            }

            // Determine customer type
            const hasBusiness = customer.businessId !== null;
            const isCreditCustomer = hasBusiness && customer.paymentTerms === true;
            const hasGroupedInvoice = hasBusiness && customer.groupedInvoice === true;

            // Get active invoices for this job
            const activeInvoices = await db
                .select({
                    id: invoices.id,
                    status: invoices.status,
                    totalAmount: invoices.totalAmount,
                    paidAmount: invoices.paidAmount,
                    requiredDeposit: invoices.requiredDeposit
                })
                .from(invoices)
                .innerJoin(invoiceItems, eq(invoiceItems.invoiceId, invoices.id))
                .where(and(
                    eq(invoiceItems.jobId, jobId),
                    eq(invoices.operatorId, operatorId),
                    ne(invoices.status, 'Voided'),
                    isNull(invoices.deletedAt)
                ));

            let newStatus = currentStatus;
            let reason = "";

            // Type 4: Business + Credit + Grouped Invoice customers
            if (isCreditCustomer && hasGroupedInvoice) {
                newStatus = "Confirmed";
                reason = "Type 4: Grouped invoice customer - immediate confirmation";
            }
            // Types 1, 2, 3: Need to check invoice and payment status
            else if (activeInvoices.length > 0) {
                // Type 3: Business + Credit customers (no grouped invoice)
                if (isCreditCustomer && !hasGroupedInvoice) {
                    newStatus = "Confirmed";
                    reason = "Type 3: Credit customer with active invoice - confirmed";
                }
                // Types 1 & 2: Normal customers and business customers without credit
                else {
                    // Check payment status for each active invoice
                    let hasRequiredPayment = false;
                    
                    for (const invoice of activeInvoices) {
                        const paidAmount = Number(invoice.paidAmount || 0);
                        const totalAmount = Number(invoice.totalAmount || 0);
                        const requiredDeposit = invoice.requiredDeposit;
                        
                        if (requiredDeposit) {
                            // Deposit required - check if deposit amount is paid
                            // For simplicity, consider any payment as deposit payment
                            if (paidAmount > 0) {
                                hasRequiredPayment = true;
                                break;
                            }
                        } else {
                            // No deposit required - check if fully paid
                            if (paidAmount >= totalAmount) {
                                hasRequiredPayment = true;
                                break;
                            }
                        }
                    }
                    
                    if (hasRequiredPayment) {
                        newStatus = "Confirmed";
                        reason = "Type 1/2: Required payment received - confirmed";
                    } else {
                        newStatus = "Provisional";
                        reason = "Type 1/2: Payment pending - provisional";
                    }
                }
            }
            // No active invoices
            else {
                if (isCreditCustomer && hasGroupedInvoice) {
                    newStatus = "Confirmed";
                    reason = "Type 4: Grouped invoice customer - no invoice needed";
                } else {
                    newStatus = "Provisional";
                    reason = "No active invoice - awaiting invoice creation";
                }
            }

            // Update status if it has changed
            if (newStatus !== currentStatus) {
                await db.update(jobs)
                    .set({
                        bookingStatus: newStatus,
                        statusUpdatedAt: new Date()
                    })
                    .where(eq(jobs.id, jobId));

                return {
                    success: true,
                    updated: true,
                    currentStatus,
                    newStatus,
                    reason
                };
            }

            return {
                success: true,
                updated: false,
                currentStatus,
                newStatus: currentStatus,
                reason: "Status is already correct"
            };

        } catch (error) {
            return {
                success: false,
                updated: false,
                error: error instanceof Error ? error.message : "Failed to recheck booking status"
            };
        }
    });
}

/**
 * Test function to debug booking status update
 * @param invoiceId The invoice ID
 * @param operatorId The operator ID
 */
export async function testBookingStatusUpdate(invoiceId: number, operatorId: string) {
    try {
        // Get invoice details
        const invoiceData = await db
            .select({
                id: invoices.id,
                customerId: invoices.customerId,
                totalAmount: invoices.totalAmount,
                paidAmount: invoices.paidAmount,
                dueAmount: invoices.dueAmount,
                requiredDeposit: invoices.requiredDeposit
            })
            .from(invoices)
            .where(eq(invoices.id, invoiceId))
            .limit(1);

        if (!invoiceData[0]) {
            return { success: false, error: "Invoice not found" };
        }

        const invoice = invoiceData[0];

        // Get customer details
        const customerData = await db
            .select({
                id: customers.id,
                businessId: customers.businessId
            })
            .from(customers)
            .where(eq(customers.id, invoice.customerId))
            .limit(1);

        if (!customerData[0]) {
            return { success: false, error: "Customer not found" };
        }

        const customer = customerData[0];
        const hasBusiness = !!customer.businessId;

        // Get operator settings
        const operatorSettings = await db
            .select({
                depositType: operatorSetting.depositType,
                depositFixedAmount: operatorSetting.depositFixedAmount,
                depositPercentage: operatorSetting.depositPercentage
            })
            .from(operatorSetting)
            .where(eq(operatorSetting.operatorId, operatorId))
            .limit(1);

        // Get payments
        const paymentsData = await db
            .select({ amount: payments.amount, status: payments.status })
            .from(payments)
            .where(and(
                eq(payments.invoiceId, invoiceId),
                eq(payments.status, "succeeded" as any)
            ));

        const totalPaid = paymentsData.reduce((sum, p) => sum + p.amount, 0);

        // Get jobs
        const jobsData = await db
            .select({
                id: jobs.id,
                type: jobs.type,
                bookingStatus: jobs.bookingStatus
            })
            .from(jobs)
            .innerJoin(invoiceItems, eq(invoiceItems.jobId, jobs.id))
            .where(and(
                eq(invoiceItems.invoiceId, invoiceId),
                eq(jobs.operatorId, operatorId)
            ));

        return {
            success: true,
            invoice,
            customer: { id: customer.id, hasBusiness, businessId: customer.businessId },
            operatorSettings: operatorSettings[0],
            payments: paymentsData,
            totalPaid,
            jobs: jobsData
        };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Test failed" };
    }
} 