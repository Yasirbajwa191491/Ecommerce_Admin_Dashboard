// lib/auth/driver-auth.ts
import { betterAuth } from "better-auth";
import { bearer } from "better-auth/plugins";
import { and, eq, sql } from "drizzle-orm";
// We now rely fully on Better-Auth’s internal session handling; no extra JWT library needed.
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { driverSession } from "~/db/schema/driver-session-schema";
import { drivers } from "~/db/schema/drivers-schema";
import { getBaseUrl } from "~/lib/utils/payment-urls";
import { type DriverSessionData } from "~/lib/validations/driver-auth";

// Direct environment variable access for driver auth
function getDriverAuthBaseUrl(): string {
    const url = process.env.BETTER_AUTH_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        'http://localhost:3000';

    // Fix protocol if missing for production domains
    if (url && !url.startsWith('http') && url.includes('savari.io')) {
        return `https://${url}`;
    }

    return url;
}

export const driverAuth = betterAuth({
    baseURL: getDriverAuthBaseUrl(),
    // Disable standard user sign-in methods; this instance is only used for programmatic
    // session handling, so we leave email/password etc. off.
    session: {
        expiresIn: 60 * 60 * 24 * 180, // 6 months in seconds
    },
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            user: drivers,
            session: driverSession,
        },
    }),
    secret: process.env.BETTER_AUTH_SECRET!,
    plugins: [bearer()],
    sessionCallback: async ({ user }: { user: { id: string; email: string } }) => {
        // Get additional driver data with operator information
        const [driverDataRaw] = await db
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
                status: drivers.status,
                createdAt: drivers.createdAt,
                updatedAt: drivers.updatedAt,
                operatorSlug: operator.slug,
                operatorName: operator.name,
            })
            .from(drivers)
            .innerJoin(operator, eq(drivers.operatorId, operator.id))
            .where(
                and(
                    eq(drivers.id, user.id),
                    eq(drivers.status, "Active"),
                    sql`${drivers.deletedAt} IS NULL`
                )
            )
            .limit(1);

        if (!driverDataRaw) {
            throw new Error("Driver not found or inactive");
        }

        return {
            driverId: user.id,
            operatorId: driverDataRaw.operatorSlug ?? "", // Using slug as operatorId
            email: user.email,
            firstName: driverDataRaw.firstName,
            lastName: driverDataRaw.lastName,
            phoneNumber: driverDataRaw.phoneNumber,
            addressLine1: driverDataRaw.addressLine1 || undefined,
            addressLine2: driverDataRaw.addressLine2 || undefined,
            city: driverDataRaw.city || undefined,
            postcode: driverDataRaw.postcode || undefined,
            country: driverDataRaw.country || undefined,
            status: driverDataRaw.status,
            createdAt: driverDataRaw.createdAt,
            updatedAt: driverDataRaw.updatedAt,
            operatorSlug: driverDataRaw.operatorSlug ?? "",
            operatorName: driverDataRaw.operatorName ?? "",
            sessionType: "driver",
        };
    },
});

// Create driver session via Better-Auth’s internal adapter. The Bearer plugin will allow
// the raw session token to be supplied in the `Authorization: Bearer <token>` header and
// will transparently transform it into a signed session cookie for Better-Auth.
export async function createDriverSession(driverData: DriverSessionData): Promise<{ token: string; expiresAt: Date }> {
    try {
        const authCtx = await driverAuth.$context;

        // Minimal GenericEndpointContext stub for internalAdapter.createSession
        const ctxStub: any = {
            headers: new Headers(),
            context: authCtx,
        };

        const sessionRow = await authCtx.internalAdapter.createSession(
            driverData.driverId,
            ctxStub,
            false // dontRememberMe
        );

        return { token: sessionRow.token, expiresAt: sessionRow.expiresAt };
    } catch (error) {
        throw new Error("Failed to create driver session");
    }
}

// Get driver session from token
export async function getDriverSessionFromToken(token: string): Promise<DriverSessionData | null> {
    try {
        const authCtx = await driverAuth.$context;
        const sessionInfo = await authCtx.internalAdapter.findSession(token);

        if (!sessionInfo) {
            return null;
        }

        // Validate driver still active (similar to sessionCallback)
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
                status: drivers.status,
                createdAt: drivers.createdAt,
                updatedAt: drivers.updatedAt,
                operatorSlug: operator.slug,
                operatorName: operator.name,
                deletedAt: drivers.deletedAt,
            })
            .from(drivers)
            .innerJoin(operator, eq(drivers.operatorId, operator.id))
            .where(eq(drivers.id, sessionInfo.user.id))
            .limit(1);

        if (!driverData || driverData.status !== "Active" || driverData.deletedAt) {
            return null;
        }

        // Construct DriverSessionData response
        const driverSession: DriverSessionData = {
            driverId: driverData.id,
            operatorId: driverData.operatorSlug ?? "", // alias for slug
            email: sessionInfo.user.email,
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
            operatorSlug: driverData.operatorSlug ?? "",
            operatorName: driverData.operatorName ?? "",
            sessionType: "driver",
        };

        return driverSession;
    } catch (error) {
        return null;
    }
}

// Validate driver session token
export async function validateDriverToken(token: string): Promise<DriverSessionData> {
    const driverSession = await getDriverSessionFromToken(token);

    if (!driverSession) {
        throw new Error("Invalid or expired driver token");
    }

    return driverSession;
}

// Revoke driver session
export async function revokeDriverSession(token: string): Promise<void> {
    try {
        const authCtx = await driverAuth.$context;
        await authCtx.internalAdapter.deleteSession(token);
    } catch (error) {
        throw new Error("Failed to revoke driver session");
    }
}

// Legacy methods for compatibility
export async function getDriverSession(): Promise<DriverSessionData | null> {
    // This method is not used in API-only mode
    return null;
}

export async function clearDriverSession(): Promise<void> {
    // This method is not used in API-only mode
    return;
}

export async function getDriverSessionOrThrow(): Promise<DriverSessionData> {
    throw new Error("Use validateDriverToken instead for API authentication");
}