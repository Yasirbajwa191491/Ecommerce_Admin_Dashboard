"use server";

import { and, eq, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { invoices } from "~/db/schema/invoice-schema";
import { payments } from "~/db/schema/payment-schema";
import { getInvoiceStatus } from "~/lib/utils/invoice-status";

/**
 * Validates that payment and invoice data is consistent after payment confirmation
 */
export async function validatePaymentConsistency(paymentIntentId: string): Promise<{
    isValid: boolean;
    errors: string[];
    details?: {
        paymentStatus: string;
        invoiceId: number;
        calculatedPaid: number;
        storedPaid: number;
        calculatedDue: number;
        storedDue: number;
        calculatedStatus: string;
        storedStatus: string;
    };
}> {
    const errors: string[] = [];

    try {
        // Get payment record
        const paymentRecord = await db
            .select({
                id: payments.id,
                invoiceId: payments.invoiceId,
                status: payments.status,
                amount: payments.amount
            })
            .from(payments)
            .where(eq(payments.stripeIntentId, paymentIntentId))
            .limit(1);

        if (paymentRecord.length === 0) {
            errors.push("Payment record not found");
            return { isValid: false, errors };
        }

        const payment = paymentRecord[0];

        if (!payment.invoiceId) {
            errors.push("Payment has no associated invoice");
            return { isValid: false, errors };
        }

        // Get invoice record
        const invoiceRecord = await db
            .select({
                id: invoices.id,
                totalAmount: invoices.totalAmount,
                paidAmount: invoices.paidAmount,
                dueAmount: invoices.dueAmount,
                status: invoices.status
            })
            .from(invoices)
            .where(eq(invoices.id, payment.invoiceId))
            .limit(1);

        if (invoiceRecord.length === 0) {
            errors.push("Associated invoice not found");
            return { isValid: false, errors };
        }

        const invoice = invoiceRecord[0];

        // Calculate actual totals from payments
        const paymentsAgg = await db
            .select({ total: sql<number>`SUM(${payments.amount})` })
            .from(payments)
            .where(and(
                eq(payments.invoiceId, payment.invoiceId),
                eq(payments.status, "succeeded")
            ));

        const calculatedPaid = paymentsAgg[0]?.total || 0;
        const calculatedDue = Number(invoice.totalAmount) - calculatedPaid;
        const calculatedStatus = getInvoiceStatus(Number(invoice.totalAmount), calculatedPaid);

        // Compare calculated vs stored values
        if (calculatedPaid !== Number(invoice.paidAmount)) {
            errors.push(`Paid amount mismatch: calculated=${calculatedPaid}, stored=${invoice.paidAmount}`);
        }

        if (calculatedDue !== Number(invoice.dueAmount)) {
            errors.push(`Due amount mismatch: calculated=${calculatedDue}, stored=${invoice.dueAmount}`);
        }

        if (calculatedStatus !== invoice.status) {
            errors.push(`Status mismatch: calculated=${calculatedStatus}, stored=${invoice.status}`);
        }

        // Check if payment status is succeeded for confirmed payments
        if (payment.status !== "succeeded") {
            errors.push(`Payment status not succeeded: ${payment.status}`);
        }

        const details = {
            paymentStatus: payment.status,
            invoiceId: payment.invoiceId,
            calculatedPaid,
            storedPaid: Number(invoice.paidAmount),
            calculatedDue,
            storedDue: Number(invoice.dueAmount),
            calculatedStatus,
            storedStatus: invoice.status
        };

        return {
            isValid: errors.length === 0,
            errors,
            details
        };

    } catch (error) {
        errors.push(`Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        return { isValid: false, errors };
    }
}

/**
 * Logs comprehensive payment operation details
 */
export async function logPaymentOperation(
    operation: string,
    paymentIntentId: string,
    operatorId: string,
    details: Record<string, any>
) {
    // Logging disabled per requirements
}

/**
 * Checks if a payment can be safely confirmed (idempotency and validation)
 */
export async function canConfirmPayment(paymentIntentId: string): Promise<{
    canConfirm: boolean;
    reason?: string;
    paymentStatus?: string;
}> {
    try {
        const paymentRecord = await db
            .select({
                id: payments.id,
                status: payments.status,
                invoiceId: payments.invoiceId
            })
            .from(payments)
            .where(eq(payments.stripeIntentId, paymentIntentId))
            .limit(1);

        if (paymentRecord.length === 0) {
            return { canConfirm: false, reason: "Payment record not found" };
        }

        const payment = paymentRecord[0];

        if (payment.status === "succeeded") {
            return {
                canConfirm: false,
                reason: "Payment already confirmed",
                paymentStatus: payment.status
            };
        }

        if (payment.status === "failed") {
            return {
                canConfirm: false,
                reason: "Payment has failed",
                paymentStatus: payment.status
            };
        }

        if (!payment.invoiceId) {
            return { canConfirm: false, reason: "Payment has no associated invoice" };
        }

        return { canConfirm: true, paymentStatus: payment.status };

    } catch (error) {
        return {
            canConfirm: false,
            reason: `Validation error: ${error instanceof Error ? error.message : 'Unknown error'}`
        };
    }
} 