import { z } from "zod";

export const nominalCodeValidation = z.object({
    operatorId: z.string().min(1, "Operator ID is required"),
    nominalNumber: z
        .union([
            z.string().min(1, "Nominal code is required").regex(/^\d+$/, "Nominal code must be a number").transform((val) => Number(val)),
            z.number().positive("Nominal code must be a positive number")
        ])
        .refine((val) => val > 0, "Nominal code must be a positive number"),
    title: z
        .string()
        .min(1, "Title is required")
        .min(2, "Title must be at least 2 characters")
        .max(50, "Title must be 50 characters or fewer")
        .trim(),
    vat: z
        .string()
        .min(1, "VAT selection is required")
        .refine(
            (val) =>
                ["20", "5", "exempt", "no", "goodsIncome", "service", "income"].includes(val),
            "Invalid VAT option"
        ),
});
