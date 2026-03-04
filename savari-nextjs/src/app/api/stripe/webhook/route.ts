import { NextRequest, NextResponse } from "next/server";
import { handleStripeWebhookWithOperatorSecret } from "~/server/payments";

export async function POST(request: NextRequest) {
    try {
        const rawBody = await request.text();
        const signature = request.headers.get('stripe-signature');

        if (!signature) {
            return NextResponse.json({ error: "No signature" }, { status: 400 });
        }

        const result = await handleStripeWebhookWithOperatorSecret(
            Buffer.from(rawBody, 'utf8'),
            signature
        );

        return NextResponse.json(result);
    } catch (error) {
        return NextResponse.json(
            { error: "Webhook handler failed" },
            { status: 400 }
        );
    }
} 