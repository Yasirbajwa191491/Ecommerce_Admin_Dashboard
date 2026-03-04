import { z } from "zod";

// Customer validation schema
export const customerSchema = z.object({
    firstName: z
        .string()
        .trim()
        .min(1, "First name is required")
        .max(50, "First name must be less than 50 characters"),

    lastName: z
        .string()
        .trim()
        .max(50, "Last name must be less than 50 characters")
        .optional()
        .or(z.literal("")),

    email: z
        .string()
        .trim()
        .min(1, "Email is required")
        .email("Invalid email format")
        .max(100, "Email must be less than 100 characters"),

    phone: z
        .string()
        .trim()
        .max(20, "Phone number must be less than 20 characters")
        .optional()
        .or(z.literal("")),

    businessId: z.string().nullable().optional().transform((val) => val === "" ? null : val),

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

    status: z.boolean().default(true),

    notes: z
        .string()
        .trim()
        .max(500, "Notes must be less than 500 characters")
        .optional()
        .or(z.literal("")),

    // Optional fields for editing existing customers
    quotes: z.number().int().min(0).optional(),
    invoices: z.number().int().min(0).optional(),
    bookings: z.number().int().min(0).optional(),
});

// Create customer schema (subset for creation)
export const createCustomerSchema = customerSchema.omit({
    quotes: true,
    invoices: true,
    bookings: true,
});

// Update customer schema (all fields optional except required ones)
export const updateCustomerSchema = customerSchema.partial().extend({
    firstName: z
        .string()
        .trim()
        .min(1, "First name is required")
        .max(50, "First name must be less than 50 characters"),
    email: z
        .string()
        .trim()
        .min(1, "Email is required")
        .email("Invalid email format")
        .max(100, "Email must be less than 100 characters"),
});

// Search parameters schema
export const customerSearchSchema = z.object({
    search: z.string().trim().optional(),
    status: z.boolean().optional(),
    businessId: z.string().optional(),
    page: z.number().int().min(1).default(1),
    limit: z.number().int().min(1).max(100).default(10),
    sortBy: z
        .enum(["firstName", "lastName", "email", "createdAt", "updatedAt"])
        .default("firstName"),
    sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

// Type exports
export type CustomerFormData = z.infer<typeof customerSchema>;
export type CreateCustomerData = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerData = z.infer<typeof updateCustomerSchema>;
export type CustomerSearchParams = z.infer<typeof customerSearchSchema>; 