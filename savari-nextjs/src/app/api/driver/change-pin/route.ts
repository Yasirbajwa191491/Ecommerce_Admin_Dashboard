import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { changeDriverPinSchema } from "~/lib/validations/driver-profile";
import { selfChangeDriverPin } from "~/server/drivers";
import { getDriverSessionOrThrow } from "~/server/services/driver-auth";

export async function POST(request: NextRequest) {
    try {
        const session = await getDriverSessionOrThrow(request);
        const body = changeDriverPinSchema.parse(await request.json());
        const result = await selfChangeDriverPin(session.driverId, body.oldPin, body.pin);
        return NextResponse.json(result, { status: result.success ? 200 : 400 });
    } catch (err) {
        if (err instanceof ZodError) {
            return NextResponse.json({ message: "Validation error", errors: err.errors }, { status: 400 });
        }
        return NextResponse.json({ message: (err as Error).message }, { status: 400 });
    }
}

export function GET() { return NextResponse.json({ success: false, error: "Method not allowed" }, { status: 405 }); }
export const PUT = GET;
export const DELETE = GET;



