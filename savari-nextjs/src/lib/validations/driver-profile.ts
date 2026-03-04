import { z } from "zod";

export const updateDriverProfileSchema = z.object({
    // If provided, first name must not be an empty string
    firstName: z
        .string()
        .min(1, "First name cannot be empty")
        .optional(),
    lastName: z.string().optional(),
    // Phone number may include digits, spaces and common phone punctuation
    phoneNumber: z
        .string()
        .optional()
        .refine(v => v === undefined || v === "" || /^[0-9+() -]+$/.test(v), {
            message: "Invalid phone number format",
        }),
    email: z.string().email().optional(),
    addressLine1: z.string().optional(),
    addressLine2: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    // Postcode must be numeric if provided
    postcode: z
        .string()
        .nullable()
        .optional()
        .refine(v => v === undefined || v === null || v === "" || /^[A-Za-z0-9\s-]{3,10}$/.test(v), {
            message: "Invalid postcode format",
        }),
    country: z.string().optional(),
}).refine(
    data =>
        Object.values(data).some(v =>
            v !== undefined && v !== null && (typeof v === "string" ? v.trim() !== "" : true)
        ),
    {
        message: "At least one field must be provided",
    }
);

export type UpdateDriverProfileData = z.infer<typeof updateDriverProfileSchema>;

export const changeDriverPinSchema = z.object({
    oldPin: z
        .string()
        .regex(/^[\d]+$/, "Old PIN must be numeric")
        .length(4, "Old PIN must be 4 digits"),
    pin: z
        .string()
        .regex(/^[\d]+$/, "PIN must be numeric")
        .length(4, "PIN must be 4 digits"),
    confirmPin: z
        .string()
        .regex(/^[\d]+$/, "PIN must be numeric")
        .length(4, "PIN must be 4 digits"),
}).refine(d => d.pin === d.confirmPin, {
    message: "Pins do not match",
    path: ["confirmPin"],
});

export type ChangeDriverPinData = z.infer<typeof changeDriverPinSchema>; 