"use server";

import { checkBookingInvoiceSync, createAdditionalInvoice, voidAndRecreateInvoice } from "~/server/invoice-sync";

export async function checkBookingInvoiceSyncAction(jobId: number, currentTotal?: number) {
    return await checkBookingInvoiceSync(jobId, currentTotal);
}

export async function voidAndRecreateInvoiceAction(jobId: number, oldInvoiceId: number) {
    return await voidAndRecreateInvoice(jobId, oldInvoiceId);
}

export async function createAdditionalInvoiceAction(jobId: number, originalInvoiceId: number) {
    return await createAdditionalInvoice(jobId, originalInvoiceId);
} 