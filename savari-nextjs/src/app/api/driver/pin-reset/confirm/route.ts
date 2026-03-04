import { NextRequest } from "next/server";
import { fail, ok } from "~/lib/utils/driver-response";
import { resetDriverPin } from "~/server/driver-pin-reset";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = await resetDriverPin(body);
        if (!result.success) return fail(result.message ?? "reset failed", [result.message ?? "reset failed"], 400);
        return ok({ message: result.message });
    } catch (error) {
        return fail("Invalid request", ["invalid request"], 400);
    }
}

export const GET = () => fail("Method not allowed", [], 405);
export const PUT = GET;
export const DELETE = GET; 