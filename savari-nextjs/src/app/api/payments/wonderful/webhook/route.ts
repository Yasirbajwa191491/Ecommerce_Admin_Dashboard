import { NextRequest, NextResponse } from "next/server";
import { handleWonderfulWebhook } from "~/server/wonderful-payments";

export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.arrayBuffer();
        const signature = request.headers.get('x-wonderful-signature') || undefined;

        const result = await handleWonderfulWebhook(Buffer.from(rawBody), signature);

        if (result.received) {
            return NextResponse.json({ received: true }, { status: 200 });
        } else {
            return NextResponse.json(
                { error: result.error || "Webhook processing failed" },
                { status: 400 }
            );
        }
    } catch (error) {
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

export async function GET() {
    return NextResponse.json({ message: "Wonderful webhook endpoint" });
} 