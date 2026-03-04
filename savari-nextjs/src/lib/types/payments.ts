import { z } from "zod";
import { paymentTypes } from "~/db/schema/payment-schema";

// Zod enums and schemas
export const paymentTypeEnum = z.enum(paymentTypes);

export const createPaymentSchema = z.object({
    invoiceId: z.number().optional(), // Nullable linkage to invoice
    amount: z.number().min(0, "Amount must be non-negative"),
    paymentDate: z.date().optional(),
    paymentType: paymentTypeEnum,
    notes: z.string().optional(),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export type PaymentQueryParams = {
    page?: number;
    limit?: number;
    search?: string;
    invoiceId?: number;
    paymentType?: (typeof paymentTypes)[number] | "all";
    status?: "succeeded" | "refund" | "processing" | "failed" | "all";
    dateFrom?: Date;
    dateTo?: Date;
    sortBy?: "id" | "paymentDate" | "amount" | "paymentType" | "createdAt";
    sortOrder?: "asc" | "desc";
}; 