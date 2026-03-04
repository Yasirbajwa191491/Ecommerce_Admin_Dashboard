import { NextRequest } from "next/server";
import { fail, ok } from "~/lib/utils/driver-response";
import { verifyDriverPinOtp } from "~/server/driver-pin-reset";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const result = await verifyDriverPinOtp(body);
        if (!result.success) return fail(result.message ?? "verify failed", [result.message ?? "verify failed"], 400);
        return ok({ message: result.message });
    } catch (error) {
        return fail("Invalid request", ["invalid request"], 400);
    }
}

export const GET = () => fail("Method not allowed", [], 405);
export const PUT = GET;
export const DELETE = GET; 