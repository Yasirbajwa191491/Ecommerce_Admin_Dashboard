import { NextRequest, NextResponse } from "next/server";
import { handleStripeCallback } from "~/server/integration-settings";

export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;

        // Create data object from URL parameters (direct from Stripe)
        const data = {
            code: searchParams.get("code"),
            state: searchParams.get("state"),
            error: searchParams.get("error"),
            error_description: searchParams.get("error_description"),
        };

        const result = await handleStripeCallback(data);

        if (result.success) {
            // Redirect to integrations page with success message
            const redirectUrl = new URL("/tms/integrations", request.url);
            redirectUrl.searchParams.set("stripe", "connected");
            return NextResponse.redirect(redirectUrl);
        } else {
            // Redirect to integrations page with error message
            const redirectUrl = new URL("/tms/integrations", request.url);
            redirectUrl.searchParams.set("stripe", "error");
            redirectUrl.searchParams.set("message", result.error || "Connection failed");
            return NextResponse.redirect(redirectUrl);
        }
    } catch (error) {

        // Redirect to integrations page with error
        const redirectUrl = new URL("/tms/integrations", request.url);
        redirectUrl.searchParams.set("stripe", "error");
        redirectUrl.searchParams.set("message", "An unexpected error occurred");
        return NextResponse.redirect(redirectUrl);
    }
}

export async function POST(request: NextRequest) {
    try {
        // Handle POST requests from frontend fallback
        const formData = await request.formData();

        const data = {
            code: formData.get("code") as string,
            state: formData.get("state") as string,
            error: formData.get("error") as string | null,
            error_description: formData.get("error_description") as string | null,
        };

        const result = await handleStripeCallback(data);

        // Return JSON response instead of redirect for POST requests
        if (result.success) {
            return NextResponse.json({
                success: true,
                message: "Stripe connected successfully",
                accountId: result.accountId
            });
        } else {
            return NextResponse.json({
                success: false,
                error: result.error || "Connection failed"
            }, { status: 400 });
        }
    } catch (error) {
        return NextResponse.json({
            success: false,
            error: "An unexpected error occurred"
        }, { status: 500 });
    }
} 