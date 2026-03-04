import { NextRequest } from "next/server";
import { fail, ok } from "~/lib/utils/driver-response";
import { updateDriverMovementStatus } from "~/server/driver_jobs";
import { getDriverSessionOrThrow } from "~/server/services/driver-auth";

export async function POST(req: NextRequest) {
    try {
        const session = await getDriverSessionOrThrow(req);
        let body: any;
        try {
            body = await req.json();
        } catch (_) {
            return fail("Invalid request body", ["invalid json body"], 400);
        }
        const { movementId } = body ?? {};
        if (!movementId) return fail("movementId required", ["movementId required"], 400);

        const movementIdNum = Number(movementId);
        if (!Number.isFinite(movementIdNum) || movementIdNum <= 0 || !Number.isInteger(movementIdNum)) {
            return fail("movementId must be a positive integer", ["movementId invalid"], 400);
        }
        const result = await updateDriverMovementStatus(session.driverId, movementIdNum, "Rejected");
        if (!result.success) {
            return fail(result.message, [result.message], 400);
        }
        return ok({
            message: result.message,
            data: result.job
        });
    } catch (err) {

        // Handle authentication errors specifically
        if (err instanceof Error) {
            if (err.message === "Missing bearer token") {
                return fail("Authentication required", ["missing_token"], 401);
            }
            if (err.message === "Invalid or expired driver token") {
                return fail("Invalid token", ["invalid_token"], 401);
            }
        }

        return fail("Internal server error", ["internal"], 500);
    }
}

export const GET = () => fail("Method not allowed", [], 405); 