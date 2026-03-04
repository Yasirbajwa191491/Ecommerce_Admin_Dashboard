import { NextRequest, NextResponse } from "next/server";
import { auth } from "~/lib/auth/auth";

export async function GET(request: NextRequest) {
    try {
        const session = await auth.api.getSession({
            headers: request.headers
        });

        return NextResponse.json({
            success: true,
            hasSession: !!session,
            hasUser: !!session?.user,
            userId: session?.user?.id,
            userName: session?.user?.name,
            activeOperatorId: session?.user?.activeOperatorId
        });
    } catch (error) {
        return NextResponse.json({
            success: false,
            error: error instanceof Error ? error.message : "Unknown error"
        });
    }
} 