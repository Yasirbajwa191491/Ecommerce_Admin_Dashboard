import { z } from "zod";

// Business validation schema - comprehensive schema with all fields
export const businessSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, "Business name is required")
        .max(100, "Business name must be less than 100 characters"),

    phone: z
        .string()
        .trim()
        .max(20, "Phone number must be less than 20 characters")
        .optional()
        .or(z.literal("")),

    email: z
        .string()
        .trim()
        .email("Invalid email format")
        .max(100, "Email must be less than 100 characters")
        .optional()
        .or(z.literal("")),

    addressLine1: z
        .string()
        .trim()
        .max(100, "Address line 1 must be less than 100 characters")
        .optional()
        .or(z.literal("")),

    addressLine2: z
        .string()
        .trim()
        .max(100, "Address line 2 must be less than 100 characters")
        .optional()
        .or(z.literal("")),

    city: z
        .string()
        .trim()
        .max(50, "City must be less than 50 characters")
        .optional()
        .or(z.literal("")),

    postcode: z
        .string()
        .trim()
        .max(20, "Postcode must be less than 20 characters")
        .optional()
        .or(z.literal("")),

    country: z
        .string()
        .trim()
        .max(50, "Country must be less than 50 characters")
        .optional()
        .or(z.literal("")),

    paymentTerms: z.boolean().default(false),
    groupedInvoice: z.boolean().default(false),
    status: z.boolean().default(true),

    // Optional fields for editing existing businesses
    quotes: z.number().int().min(0).optional(),
    invoices: z.number().int().min(0).optional(),
    bookings: z.number().int().min(0).optional(),
});

// Create business schema (subset for creation)
export const createBusinessSchema = businessSchema.omit({
    quotes: true,
    invoices: true,
    bookings: true,
});

// Update business schema (all fields optional except required ones)
export const updateBusinessSchema = businessSchema.partial().extend({
    name: z
        .string()
        .trim()
        .min(1, "Business name is required")
        .max(100, "Business name must be less than 100 characters"),
});

// Search parameters schema
export const businessSearchSchema = z.object({
    search: z.string().trim().optional(),
    status: z.boolean().optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(10),
    sortBy: z
        .enum(["name", "createdAt", "updatedAt"])
        .default("name"),
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

// Type exports
export type BusinessFormData = z.infer<typeof businessSchema>;
export type CreateBusinessData = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessData = z.infer<typeof updateBusinessSchema>;
export type BusinessSearchParams = z.infer<typeof businessSearchSchema>;

// Legacy company info schema for operator settings (keeping for backward compatibility)
export const companyInfoSchema = z.object({
    logo: z.string().optional(),
    company_name: z.string().min(1, "Company name is required"),
    email: z
        .string()
        .min(1, "Email is required")
        .email("Invalid email format"),
    salesEmail: z.string().optional(),
    phone: z
        .string()
        .optional()
        .refine((value) => !value || /^[0-9+() -]+$/.test(value), {
            message: "Invalid phone number format",
        }),
    vat_number: z.string().optional(),
    registration_no: z.string().optional(),
    address: z.string().optional(),
    address_line2: z.string().optional(),
    country: z.string().optional(),
    city: z.string().optional(),
    post_code: z.string().optional(),
    deposit_required: z.boolean().default(false),
    deposit_type: z
        .enum(["percentage", "fixed"])
        .default("percentage")
        .optional(),
    deposit_percentage: z
        .union([
            z.number().min(1, "Must be at least 1%").max(100, "Must be at most 100%"),
            z.null(),
            z.literal(0).transform(() => null),
        ])
        .optional()
        .default(null),
    deposit_fixed_amount: z
        .union([
            z.number().positive("Must be greater than 0"),
            z.null(),
            z.literal(0).transform(() => null),
        ])
        .optional()
        .default(null),
    bank_details: z.string().optional(),
    website: z.string().optional(),
}).superRefine((data, ctx) => {
    if (!data.deposit_required) return;

    if (data.deposit_type === "percentage") {
        if (data.deposit_percentage == null) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Percentage is required when deposit type is percentage",
                path: ["deposit_percentage"],
            });
        }
        data.deposit_fixed_amount = null;
    } else if (data.deposit_type === "fixed") {
        if (data.deposit_fixed_amount == null) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Fixed amount is required when deposit type is fixed",
                path: ["deposit_fixed_amount"],
            });
        }
        data.deposit_percentage = null;
    }
});

export type CompanyInfoType = z.infer<typeof companyInfoSchema>;

export type FormErrors = Partial<Record<keyof CompanyInfoType, string>> & {
    general?: string;
};

export const validateBusinessProfile = (
    data: Partial<CompanyInfoType>
): { isValid: boolean; errors: FormErrors } => {
    try {
        const result = companyInfoSchema.safeParse(data);

        if (!result.success) {
            const errors: FormErrors = {};
            result.error.errors.forEach((err) => {
                const path = err.path[0] as keyof CompanyInfoType;
                if (path) errors[path] = err.message;
            });
            return { isValid: false, errors };
        }

        return { isValid: true, errors: {} };
    } catch {
        return {
            isValid: false,
            errors: { general: "An unexpected validation error occurred" },
        };
    }
};

export const validateLogoFile = (
    file: File
): { isValid: boolean; error?: string } => {
    const validTypes = ["image/jpeg", "image/png", "image/svg+xml"];
    if (!validTypes.includes(file.type)) {
        return { isValid: false, error: "Only JPG, PNG, and SVG files are allowed" };
    }

    if (file.size > 2 * 1024 * 1024) {
        return { isValid: false, error: "File size must be less than 2MB" };
    }

    return { isValid: true };
};
