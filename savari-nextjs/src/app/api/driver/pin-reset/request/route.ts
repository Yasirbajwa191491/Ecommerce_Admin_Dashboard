import { NextRequest } from "next/server";
import { fail, ok } from "~/lib/utils/driver-response";
import { requestDriverPinReset } from "~/server/driver-pin-reset";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = await requestDriverPinReset(body);
        if (!result.success) return fail(result.message ?? "request failed", [result.message ?? "request failed"], 400);
        return ok({ message: result.message });
    } catch (error) {
        return fail("Invalid request", ["invalid request"], 400);
    }
}

// Unsupported methods
export const GET = () => fail("Method not allowed", [], 405);
export const PUT = GET;
export const DELETE = GET; 