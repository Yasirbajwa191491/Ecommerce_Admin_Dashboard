import { z } from "zod";

export const settingsSchema = z
    .object({
        companyName: z.string().min(1, "Company name is required").max(100),
        email: z.string()
            .min(1, "Email is required")
            .email("Invalid email format")
            .max(100),
        salesEmail: z.string()
            .email("Invalid email format")
            .max(100)
            .optional()
            .or(z.literal(""))
            .transform(v => v === "" ? null : v),
        bookingEmail: z.string()
            .email("Invalid email format")
            .max(100)
            .optional()
            .or(z.literal(""))
            .transform(v => v === "" ? null : v),
        accountsEmail: z.string()
            .email("Invalid email format")
            .max(100)
            .optional()
            .or(z.literal(""))
            .transform(v => v === "" ? null : v),
        phone: z.string()
            .max(20)
            .refine((value) => !value || /^[0-9+() -]+$/.test(value), {
                message: "Invalid phone number format",
            })
            .optional()
            .transform(v => v === "" ? null : v),
        vatNumber: z.string()
            .max(50)
            .optional()
            .transform(v => v === "" ? null : v),
        registrationNo: z.string()
            .max(50)
            .optional()
            .transform(v => v === "" ? null : v),
        address: z.string()
            .max(200)
            .optional()
            .transform(v => v === "" ? null : v),
        addressLine2: z.string()
            .max(200)
            .optional()
            .transform(v => v === "" ? null : v),
        country: z.string()
            .max(100)
            .optional()
            .transform(v => v === "" ? null : v),
        city: z.string()
            .max(100)
            .optional()
            .transform(v => v === "" ? null : v),
        postCode: z.string()
            .max(20)
            .optional()
            .transform(v => v === "" ? null : v),
        depositRequired: z.boolean().default(false),
        depositType: z
            .enum(["Percentage", "Fixed"])
            .optional()
            .transform(val => val?.toLowerCase() === "percentage" ? "Percentage" :
                val?.toLowerCase() === "fixed" ? "Fixed" : null),
        depositPercentage: z
            .union([
                z.number().min(1, "Must be at least 1%").max(100, "Must be at most 100%"),
                z.null(),
                z.literal(0).transform(() => null),
            ])
            .optional()
            .default(null),
        depositFixedAmount: z
            .union([
                z.number().positive("Must be greater than 0"),
                z.null(),
                z.literal(0).transform(() => null),
            ])
            .optional()
            .default(null),
        logoUrl: z.string()
            .nullable()
            .optional(),
        bankDetails: z.string()
            .max(1000, "Bank details must be less than 1000 characters")
            .optional()
            .transform(v => v === "" ? null : v)
            .nullable()
            .default(null)
    })
    .superRefine((data, ctx) => {
        if (!data.depositRequired) return;

        if (data.depositType === "Percentage") {
            if (data.depositPercentage == null) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Percentage is required when deposit type is Percentage",
                    path: ["depositPercentage"],
                });
            }
            if (data.depositFixedAmount != null) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Fixed amount should not be provided when deposit type is Percentage",
                    path: ["depositFixedAmount"],
                });
            }
        }
        else if (data.depositType === "Fixed") {
            if (data.depositFixedAmount == null) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Fixed amount is required when deposit type is Fixed",
                    path: ["depositFixedAmount"],
                });
            }
            if (data.depositPercentage != null) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Percentage should not be provided when deposit type is Fixed",
                    path: ["depositPercentage"],
                });
            }
        }
        else {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Deposit type is required when deposit is required",
                path: ["depositType"],
            });
        }
    });

export type SettingsData = z.infer<typeof settingsSchema>;