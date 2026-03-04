import { NextRequest } from "next/server";
import { validateDriverToken } from "~/lib/auth/driver-auth-plugin";
import type { DriverSessionData } from "~/lib/validations/driver-auth";

export function extractBearerToken(request: NextRequest): string | null {
    const header = request.headers.get("authorization") || "";
    const match = header.match(/Bearer\s+(.*)/i);
    return match?.[1]?.trim() || null;
}

export async function getDriverSessionOrThrow(request: NextRequest): Promise<DriverSessionData> {
    const token = extractBearerToken(request);
    if (!token) {
        throw new Error("Missing bearer token");
    }
    return await validateDriverToken(token);
} 