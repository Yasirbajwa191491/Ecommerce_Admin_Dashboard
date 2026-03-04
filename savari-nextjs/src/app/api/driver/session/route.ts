import { NextRequest } from "next/server";
import { revokeDriverSession, validateDriverToken } from "~/lib/auth/driver-auth-plugin";
import { fail, ok } from "~/lib/utils/driver-response";

// Get current driver session
export async function GET(request: NextRequest) {
    try {
        const authHeader = request.headers.get("authorization");

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return fail("Missing bearer token", ["missing bearer token"], 401);
        }

        const token = authHeader.substring(7); // Remove "Bearer " prefix

        // Validate token using JWT
        const driverSession = await validateDriverToken(token);

        return ok({
            driver: {
                id: driverSession.driverId,
                firstName: driverSession.firstName,
                lastName: driverSession.lastName,
                email: driverSession.email,
                phoneNumber: driverSession.phoneNumber,
                addressLine1: driverSession.addressLine1,
                addressLine2: driverSession.addressLine2,
                city: driverSession.city,
                postcode: driverSession.postcode,
                country: driverSession.country,
                status: driverSession.status,
                createdAt: driverSession.createdAt,
                updatedAt: driverSession.updatedAt,
                operatorId: driverSession.operatorSlug, // Send operator slug as operatorId
            },
        });
    } catch (error) {
        return fail("Invalid or expired token", ["invalid token"], 401);
    }
}

// Revoke driver session (logout)
export async function DELETE(request: NextRequest) {
    try {
        const authHeader = request.headers.get("authorization");

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return fail("Missing bearer token", ["missing bearer token"], 401);
        }

        const token = authHeader.substring(7); // Remove "Bearer " prefix

        // Revoke session using JWT validation
        await revokeDriverSession(token);

        return ok({ message: "Session revoked" });
    } catch (error) {
        return fail("Failed to revoke session", ["internal"], 500);
    }
}

// Handle unsupported methods
export const POST = () => fail("Method not allowed", [], 405);
export const PUT = POST; 