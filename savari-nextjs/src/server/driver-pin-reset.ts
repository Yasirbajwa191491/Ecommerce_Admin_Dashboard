"use server";

import { and, eq, sql } from "drizzle-orm";
import { nanoid } from "nanoid";
import { ResetPinConfirmationEmail, ResetPinOTPEmail } from "~/components/features/email/reset-pin";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { driverPinResetToken } from "~/db/schema/driver-pin-reset-schema";
import { drivers } from "~/db/schema/drivers-schema";
import { encryptString } from "~/lib/utils/idHasher";
import {
    confirmDriverPinSchema,
    requestDriverPinResetSchema,
    verifyDriverPinOtpSchema,
    type ConfirmDriverPinData,
    type RequestDriverPinResetData,
    type VerifyDriverPinOtpData,
} from "~/lib/validations/driver-pin-reset";
import { sendEmail } from "./services/email";

// Rate-limiter similar to password reset
const rateLimiter = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 3600000; // 1 hour
const MAX_ATTEMPTS = 10;

function cleanupRateLimit() {
    const now = Date.now();
    for (const [key, attempts] of rateLimiter.entries()) {
        const valid = attempts.filter(t => now - t < RATE_LIMIT_WINDOW);
        if (valid.length === 0) rateLimiter.delete(key); else rateLimiter.set(key, valid);
    }
}

function generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function requestDriverPinReset(data: RequestDriverPinResetData) {
    // Validate
    const validated = requestDriverPinResetSchema.parse(data);

    cleanupRateLimit();
    const rlKey = `driver_pin_reset_${validated.email.toLowerCase()}`;
    const now = Date.now();
    const atts = rateLimiter.get(rlKey) ?? [];
    if (atts.filter(t => now - t < RATE_LIMIT_WINDOW).length >= MAX_ATTEMPTS) {
        return { success: false, message: "Too many attempts. Please try again later." };
    }
    rateLimiter.set(rlKey, [...atts, now]);

    // Fetch operator
    const [op] = await db.select().from(operator).where(eq(operator.slug, validated.operatorId)).limit(1);
    if (!op) return { success: false, message: "Unknown operator" };

    // Fetch driver
    const [drv] = await db
        .select({ id: drivers.id, email: drivers.email })
        .from(drivers)
        .where(and(eq(drivers.email, validated.email), eq(drivers.operatorId, op.id), sql`${drivers.deletedAt} IS NULL`))
        .limit(1);

    if (!drv) {
        return { success: true, message: "If this email is registered, you will receive an OTP." };
    }

    // Invalidate previous tokens
    await db.delete(driverPinResetToken).where(eq(driverPinResetToken.driverId, drv.id));

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    await db.insert(driverPinResetToken).values({
        id: nanoid(),
        driverId: drv.id,
        otp,
        expiresAt,
        used: false,
    });

    // Send email
    await sendEmail({
        to: drv.email,
        subject: "Reset your Savari Driver PIN",
        html: ResetPinOTPEmail({ otp }),
    });

    return { success: true, message: "OTP sent to email." };
}

export async function verifyDriverPinOtp(data: VerifyDriverPinOtpData) {
    const validated = verifyDriverPinOtpSchema.parse(data);

    // Get operator and driver
    const [op] = await db.select().from(operator).where(eq(operator.slug, validated.operatorId)).limit(1);
    if (!op) return { success: false, message: "Invalid details" };

    const [drv] = await db.select().from(drivers).where(and(eq(drivers.email, validated.email), eq(drivers.operatorId, op.id))).limit(1);
    if (!drv) return { success: false, message: "Invalid details" };

    // Find token
    const [token] = await db
        .select()
        .from(driverPinResetToken)
        .where(and(eq(driverPinResetToken.driverId, drv.id), eq(driverPinResetToken.otp, validated.otp)))
        .limit(1);

    if (!token) return { success: false, message: "Invalid or expired OTP" };
    if (token.used) return { success: false, message: "OTP already used" };
    if (new Date() > token.expiresAt) {
        await db.delete(driverPinResetToken).where(eq(driverPinResetToken.id, token.id));
        return { success: false, message: "OTP expired" };
    }

    return { success: true, message: "OTP verified" };
}

export async function resetDriverPin(data: ConfirmDriverPinData) {
    const validated = confirmDriverPinSchema.parse(data);

    // Verify OTP first
    const verifyResult = await verifyDriverPinOtp({ email: validated.email, operatorId: validated.operatorId, otp: validated.otp });
    if (!verifyResult.success) return verifyResult;

    // Get operator and driver
    const [op] = await db.select().from(operator).where(eq(operator.slug, validated.operatorId)).limit(1);
    if (!op) return { success: false, message: "Invalid details" };
    const [drv] = await db.select().from(drivers).where(and(eq(drivers.email, validated.email), eq(drivers.operatorId, op.id))).limit(1);
    if (!drv) return { success: false, message: "Invalid details" };

    // Update PIN

    const encodedPin = encryptString(validated.pin);

    await db
        .update(drivers)
        .set({ pin: encodedPin, updatedAt: new Date() })
        .where(eq(drivers.id, drv.id));

    // Mark token used
    await db
        .update(driverPinResetToken)
        .set({ used: true })
        .where(and(eq(driverPinResetToken.driverId, drv.id), eq(driverPinResetToken.otp, validated.otp)));

    // Send confirmation email
    await sendEmail({
        to: drv.email,
        subject: "Driver PIN changed",
        html: ResetPinConfirmationEmail(),
    });

    return { success: true, message: "PIN updated successfully." };
} 