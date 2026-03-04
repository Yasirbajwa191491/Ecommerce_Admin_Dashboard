import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "~/db/drizzle";
import { drivers } from "~/db/schema/drivers-schema";
import { fail, ok } from "~/lib/utils/driver-response";
import { driverLoginSchema } from "~/lib/validations/driver-auth";
import { loginDriver } from "~/server/driver-auth";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const validatedData = driverLoginSchema.parse(body);

        const result = await loginDriver(validatedData);

        if (!result.success) {
            return fail(result.error ?? "Invalid credentials", [result.error ?? "Invalid credentials"], 401);
        }

        // Update last login details
        try {
            const [updated] = await db.update(drivers)
                .set({
                    lastLoginAt: new Date(),
                    lastLoginIp: request.headers.get("x-forwarded-for") ?? null,
                    lastLoginUserAgent: request.headers.get("user-agent") || null,
                })
                .where(eq(drivers.id, result.driver!.driverId))
                .returning({ lastLoginAt: drivers.lastLoginAt });

            // Update the result.driver with the new lastLoginAt
            if (updated) {
                result.driver!.lastLoginAt = updated.lastLoginAt;
            }
        } catch (e) {
        }
        return ok({
            token: result.token,
            expiresAt: result.expiresAt,
            driver: {
                id: result.driver!.driverId,
                firstName: result.driver!.firstName,
                lastName: result.driver!.lastName,
                email: result.driver!.email,
                phoneNumber: result.driver!.phoneNumber,
                addressLine1: result.driver!.addressLine1,
                addressLine2: result.driver!.addressLine2,
                city: result.driver!.city,
                postcode: result.driver!.postcode,
                country: result.driver!.country,
                status: result.driver!.status,
                createdAt: result.driver!.createdAt,
                updatedAt: result.driver!.updatedAt,
                lastLoginAt: result.driver!.lastLoginAt,
                operatorId: result.driver!.operatorSlug, // Send operator slug as operatorId
            },
        });
    } catch (error) {
        if (error instanceof SyntaxError) {
            return fail("Invalid request body", ["empty request body"], 400);
        }
        return fail("Invalid login credentials", ["login failed"], 400);
    }
}

// Handle unsupported methods
export const GET = () => fail("Method not allowed", [], 405);
export const PUT = GET;
export const DELETE = GET; 