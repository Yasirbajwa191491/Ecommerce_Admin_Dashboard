import { z } from "zod";

// Driver login request schema
export const driverLoginSchema = z.object({
    email: z.string().email("Invalid email address"),
    operatorId: z.string().min(1, "Operator ID is required"), // This is the operator slug
    pin: z.string().min(4, "PIN must be at least 4 characters"),
});

export type DriverLoginData = z.infer<typeof driverLoginSchema>;

// Driver session data type (includes all driver table fields)
export interface DriverSessionData {
    driverId: string;
    operatorId: string; // This is the operator slug
    email: string;
    firstName: string;
    lastName?: string;
    phoneNumber?: string;
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    postcode?: string;
    country?: string;
    status: "Active" | "Inactive";
    createdAt: Date;
    updatedAt: Date;
    lastLoginAt?: Date | null;
    operatorSlug: string;
    operatorName: string;
    sessionType: "driver";
} 