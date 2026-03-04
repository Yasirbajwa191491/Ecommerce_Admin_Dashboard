import { NextRequest, NextResponse } from "next/server";
import { confirmPayment } from "~/server/payments";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { paymentIntentId, operatorId } = body;

        if (!paymentIntentId || !operatorId) {
            return NextResponse.json(
                { error: "Missing paymentIntentId or operatorId" },
                { status: 400 }
            );
        }

        const result = await confirmPayment(paymentIntentId, operatorId);

        if (!result.success) {
            return NextResponse.json(
                { error: result.error },
                { status: 400 }
            );
        }

        return NextResponse.json(result);
    } catch (error) {
        return NextResponse.json(
            { error: "Payment confirmation failed" },
            { status: 500 }
        );
    }
} 