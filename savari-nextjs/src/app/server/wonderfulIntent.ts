"use server";

import { decodeId } from "~/lib/utils/idHasher";
import { createWonderfulPaymentIntent } from "~/server/wonderful-payments";

export async function createWonderfulIntentAction(operatorId: string, hashedInvoiceId: string, amount: number) {
    const invoiceId = decodeId(hashedInvoiceId);
    const result = await createWonderfulPaymentIntent(operatorId, invoiceId, amount, hashedInvoiceId);

    if (!result.success) {
        return {
            success: false,
            error: result.error
        };
    }

    return {
        success: true,
        paymentIntentId: result.paymentIntentId,
        paymentUrl: result.payment_url
    };
} 