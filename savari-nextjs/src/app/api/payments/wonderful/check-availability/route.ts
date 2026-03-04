import { NextRequest, NextResponse } from "next/server";
import { isWonderfulSuitableForAmount } from "~/lib/utils/wonderful-utils";

export async function GET(request: NextRequest) {
    try {
        const searchParams = request.nextUrl.searchParams;
        const amount = searchParams.get('amount');

        if (!amount) {
            return NextResponse.json(
                { error: "Amount parameter is required" },
                { status: 400 }
            );
        }

        const amountInPence = parseInt(amount, 10);

        if (isNaN(amountInPence)) {
            return NextResponse.json(
                { error: "Invalid amount parameter" },
                { status: 400 }
            );
        }

        const result = isWonderfulSuitableForAmount(amountInPence);

        return NextResponse.json({
            amount: amountInPence,
            amountInGBP: `£${(amountInPence / 100).toFixed(2)}`,
            ...result
        });
    } catch (error) {
        return NextResponse.json(
            { error: "Failed to check Wonderful availability" },
            { status: 500 }
        );
    }
} 