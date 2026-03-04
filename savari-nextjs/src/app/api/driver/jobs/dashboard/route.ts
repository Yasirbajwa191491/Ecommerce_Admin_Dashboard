import { NextRequest } from "next/server";
import { z, ZodError } from "zod";
import { fail, ok } from "~/lib/utils/driver-response";
import { getDriverJobsDashboard, type DriverJobsFilters } from "~/server/driver_jobs";
import { getDriverSessionOrThrow } from "~/server/services/driver-auth";

export const POST = () => fail("Method not allowed", [], 405);
export const PUT = POST;
export const DELETE = POST;

export async function GET(request: NextRequest) {
    try {
        const session = await getDriverSessionOrThrow(request);
        const url = new URL(request.url);

        // Extract query params (undefined if not present or if "null" string)
        const queryParams = {
            preset: url.searchParams.get("preset") === "null" ? undefined : url.searchParams.get("preset") || undefined,
            from: url.searchParams.get("from") === "null" ? undefined : url.searchParams.get("from") || undefined,
            to: url.searchParams.get("to") === "null" ? undefined : url.searchParams.get("to") || undefined,
            status: url.searchParams.get("status") === "null" ? undefined : url.searchParams.get("status") || undefined,
        } as const;

        /*
         * Validate search parameters
         * - `preset` must be one of the allowed enum values (null values are ignored)
         * - `from` / `to` (if supplied) must be valid ISO-8601 date strings (null values are ignored)
         * - `status` must be one of the allowed movement status values (null values are ignored)
         */
        const querySchema = z.object({
            preset: z.enum(["today", "currentWeek", "currentMonth"]).optional(),
            from: z.string().optional(),
            to: z.string().optional(),
            status: z.enum(["Pending", "Dispatched", "Accepted", "Rejected"]).optional(),
        }).superRefine((data, ctx) => {
            if (data.from && Number.isNaN(Date.parse(data.from))) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid 'from' date", path: ["from"] });
            }
            if (data.to && Number.isNaN(Date.parse(data.to))) {
                ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid 'to' date", path: ["to"] });
            }
        });

        const { preset, from, to, status } = querySchema.parse(queryParams);

        const filters: DriverJobsFilters = {
            preset,
            fromDate: from ? new Date(from) : undefined,
            toDate: to ? new Date(to) : undefined,
            status,
        };

        const data = await getDriverJobsDashboard(session.driverId, filters);
        return ok(data);
    } catch (err) {
        if (err instanceof ZodError) {
            const errs = err.errors.map(e => e.message);
            return fail("Invalid parameters", errs, 400);
        }
        return fail((err as Error).message, [(err as Error).message], 400);
    }
}