import type { InvoiceStatus } from "~/db/schema/invoice-schema";

export function getInvoiceStatus(total: number, paid: number): InvoiceStatus {
    if (paid >= total) {
        return Math.abs(paid - total) <= 1 ? "Paid" : "Overpaid";
    }
    if (paid > 0) return "Part Paid";
    return "Unpaid";
} 