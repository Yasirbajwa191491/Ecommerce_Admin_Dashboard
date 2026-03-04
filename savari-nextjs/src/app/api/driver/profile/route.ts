import { NextRequest } from "next/server";
import { ZodError } from "zod";
import { fail, ok } from "~/lib/utils/driver-response";
import { updateDriverProfileSchema } from "~/lib/validations/driver-profile";
import { selfUpdateDriverProfile } from "~/server/drivers";
import { getDriverSessionOrThrow } from "~/server/services/driver-auth";

export async function PUT(request: NextRequest) {
    try {
        const session = await getDriverSessionOrThrow(request);
        const body = updateDriverProfileSchema.parse(await request.json());
        const result = await selfUpdateDriverProfile(session.driverId, body);
        if (!result.success) {
            return fail(result.message ?? "update failed", [result.message ?? "update failed"], 400);
        }
        return ok(result.driver);
    } catch (err) {
        if (err instanceof ZodError) {
            const errs = err.errors.map(e => e.message);
            return fail("Validation error", errs, 400);
        }
        return fail((err as Error).message, [(err as Error).message], 400);
    }
}

// unsupported
export const GET = () => fail("Method not allowed", [], 405);
export const POST = GET;
export const DELETE = GET; 