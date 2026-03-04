import { NextRequest, NextResponse } from "next/server";
import { getWonderfulSupportedBanks } from "~/server/wonderful-payments";

export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const apiKey = searchParams.get('apiKey');

        if (!apiKey) {
            return NextResponse.json(
                { error: "API key is required" },
                { status: 400 }
            );
        }


        // Test the supported banks endpoint
        const banks = await getWonderfulSupportedBanks(apiKey);

        return NextResponse.json({
            success: true,
            message: "Wonderful API is accessible",
            banks: banks.slice(0, 3) // Return first 3 banks for testing
        });
    } catch (error) {
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "API test failed"
            },
            { status: 500 }
        );
    }
} 