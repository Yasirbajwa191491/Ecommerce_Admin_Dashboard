import { z } from "zod";

export const CUSTOMER_STATUS = {
    ACTIVE: "active",
    INACTIVE: "inactive",
} as const;

export type CustomerStatus = typeof CUSTOMER_STATUS[keyof typeof CUSTOMER_STATUS];

export const businessSchema = z.object({
    name: z.string().min(1, "Business Name is required"),
    phone: z.string().min(1, "Phone Number is required"),
    email: z.string().min(1, "Email is required").email("Invalid email format"),
    addressLine1: z.string().min(1, "Address Line 1 is required"),
    addressLine2: z.string().optional(),
    city: z.string().optional(),
    postcode: z.string().optional(),
    country: z.string().min(1, "Country is required"),
    paymentTerms: z.boolean(),
    status: z.enum([CUSTOMER_STATUS.ACTIVE, CUSTOMER_STATUS.INACTIVE]),
});

export type BusinessInput = z.infer<typeof businessSchema>;
export type BusinessCreateInput = BusinessInput & { operatorId: string };
export type BusinessUpdateInput = Partial<BusinessInput>;