"use server";

import { decodeId } from "~/lib/utils/idHasher";
import { createInvoicePaymentIntent } from "~/server/payments";

export async function createInvoiceIntentAction(operatorId: string, hashedInvoiceId: string, amount: number) {
    try {
        const invoiceId = decodeId(hashedInvoiceId);
        const result = await createInvoicePaymentIntent(operatorId, invoiceId, amount);
        return {
            success: true,
            clientSecret: result.clientSecret,
            publishableKey: result.publishableKey
        };
    } catch (error) {
        // Return a structured error response instead of throwing
        return {
            success: false,
            error: error instanceof Error ? error.message : "An unexpected error occurred"
        };
    }
} 