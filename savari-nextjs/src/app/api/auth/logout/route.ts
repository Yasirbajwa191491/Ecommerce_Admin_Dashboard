import { NextRequest, NextResponse } from "next/server";
import { auth } from "~/lib/auth/auth";

export async function POST(request: NextRequest) {
    try {
        // Clear the session using better-auth
        await auth.api.signOut({
            headers: request.headers,
        });

        // Create response with cleared cookies
        const response = NextResponse.json({ success: true, message: "Logged out successfully" });

        // Explicitly clear session cookies
        const cookieOptions = {
            path: "/",
            maxAge: 0,
            expires: new Date(0),
        };

        response.cookies.set("better-auth.session_token", "", cookieOptions);
        response.cookies.set("better-auth.session-token", "", cookieOptions);

        return response;
    } catch (error) {

        // Even if there's an error, still clear cookies and return success
        const response = NextResponse.json({ success: true, message: "Logged out with cleanup" });

        const cookieOptions = {
            path: "/",
            maxAge: 0,
            expires: new Date(0),
        };

        response.cookies.set("better-auth.session_token", "", cookieOptions);
        response.cookies.set("better-auth.session-token", "", cookieOptions);

        return response;
    }
} 