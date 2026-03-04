import { z } from "zod";

export const requestDriverPinResetSchema = z.object({
    email: z.string().email("Invalid email address"),
    operatorId: z.string().min(1, "Operator ID is required"),
});

export const verifyDriverPinOtpSchema = z.object({
    email: z.string().email("Invalid email address"),
    operatorId: z.string().min(1, "Operator ID is required"),
    otp: z.string().length(6, "OTP must be 6 digits"),
});

export const confirmDriverPinSchema = z.object({
    email: z.string().email("Invalid email address"),
    operatorId: z.string().min(1, "Operator ID is required"),
    otp: z.string().length(6, "OTP must be 6 digits"),
    pin: z.string().length(4, "PIN must be 4 digits"),
    confirmPin: z.string().length(4, "PIN must be 4 digits"),
}).refine(data => data.pin === data.confirmPin, {
    message: "Pins do not match",
    path: ["confirmPin"],
});

export type RequestDriverPinResetData = z.infer<typeof requestDriverPinResetSchema>;
export type VerifyDriverPinOtpData = z.infer<typeof verifyDriverPinOtpSchema>;
export type ConfirmDriverPinData = z.infer<typeof confirmDriverPinSchema>; 