import { NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { fail, ok } from "~/lib/utils/driver-response";
import { getDriverJobByMovementId } from "~/server/driver_jobs";
import { getDriverSessionOrThrow } from "~/server/services/driver-auth";

export const POST = () => fail("Method not allowed", [], 405);
export const PUT = POST;
export const DELETE = POST;

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ movementId: string }> }
) {
    try {
        const session = await getDriverSessionOrThrow(request);
        const resolvedParams = await params;

        // Validate movement ID parameter
        const movementIdSchema = z.object({
            movementId: z.string().transform((val) => {
                const num = parseInt(val, 10);
                if (isNaN(num)) {
                    throw new Error("Invalid movement ID");
                }
                return num;
            }),
        });

        const { movementId } = movementIdSchema.parse(resolvedParams);

        const data = await getDriverJobByMovementId(session.driverId, movementId);

        if (!data) {
            return fail("Job not found or not assigned to this driver", [], 404);
        }

        return ok(data);
    } catch (err) {
        if (err instanceof ZodError) {
            const errs = err.errors.map(e => e.message);
            return fail("Invalid parameters", errs, 400);
        }
        return fail((err as Error).message, [(err as Error).message], 400);
    }
}