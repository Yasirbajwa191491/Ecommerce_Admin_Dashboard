"use server";

import { and, eq, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { drivers } from "~/db/schema/drivers-schema";
import { createDriverSession } from "~/lib/auth/driver-auth-plugin";
import { decryptString } from "~/lib/utils/idHasher";
import { type DriverLoginData, type DriverSessionData } from "~/lib/validations/driver-auth";

export async function loginDriver(data: DriverLoginData): Promise<{
    success: boolean;
    error?: string;
    token?: string;
    expiresAt?: Date;
    driver?: DriverSessionData;
}> {
    try {
        // 1. Find operator by slug
        const [operatorData] = await db
            .select()
            .from(operator)
            .where(eq(operator.slug, data.operatorId))
            .limit(1);

        if (!operatorData) {
            return {
                success: false,
                error: "Invalid login credentials",
            };
        }

        // 2. Find driver by email within the operator and get all fields
        const [driverData] = await db
            .select({
                id: drivers.id,
                firstName: drivers.firstName,
                lastName: drivers.lastName,
                email: drivers.email,
                phoneNumber: drivers.phoneNumber,
                addressLine1: drivers.addressLine1,
                addressLine2: drivers.addressLine2,
                city: drivers.city,
                postcode: drivers.postcode,
                country: drivers.country,
                pin: drivers.pin,
                status: drivers.status,
                createdAt: drivers.createdAt,
                updatedAt: drivers.updatedAt,
                lastLoginAt: drivers.lastLoginAt,
            })
            .from(drivers)
            .where(
                and(
                    eq(drivers.email, data.email),
                    eq(drivers.operatorId, operatorData.id),
                    eq(drivers.status, "Active"),
                    sql`${drivers.deletedAt} IS NULL`
                )
            )
            .limit(1);

        if (!driverData) {
            return {
                success: false,
                error: "Invalid login credentials",
            };
        }

        // 3. Verify PIN by decrypting the stored PIN and comparing
        let pinsMatch = false;

        try {
            // Try to decrypt the stored PIN (new format)
            const storedPin = decryptString(driverData.pin || "");
            pinsMatch = data.pin === storedPin;
        } catch (decryptError) {
            // Fallback: Try SHA-256 hash comparison (legacy format)
            const { createHash } = await import("crypto");
            const hashedPin = createHash("sha256").update(data.pin).digest("hex");
            pinsMatch = hashedPin === driverData.pin;
        }

        if (!pinsMatch) {
            return {
                success: false,
                error: "Invalid login credentials",
            };
        }

        // 4. Create driver session data with all fields and operator slug as operatorId
        const sessionData: DriverSessionData = {
            driverId: driverData.id,
            operatorId: operatorData.slug || "", // Use operator slug as operatorId
            email: driverData.email,
            firstName: driverData.firstName,
            lastName: driverData.lastName || undefined,
            phoneNumber: driverData.phoneNumber || undefined,
            addressLine1: driverData.addressLine1 || undefined,
            addressLine2: driverData.addressLine2 || undefined,
            city: driverData.city || undefined,
            postcode: driverData.postcode || undefined,
            country: driverData.country || undefined,
            status: driverData.status,
            createdAt: driverData.createdAt,
            updatedAt: driverData.updatedAt,
            lastLoginAt: driverData.lastLoginAt || null,
            operatorSlug: operatorData.slug || "",
            operatorName: operatorData.name,
            sessionType: "driver",
        };

        // 5. Create session using JWT
        const session = await createDriverSession(sessionData);

        return {
            success: true,
            token: session.token,
            expiresAt: session.expiresAt,
            driver: sessionData,
        };

    } catch (error) {
        return {
            success: false,
            error: "Login failed",
        };
    }
} 