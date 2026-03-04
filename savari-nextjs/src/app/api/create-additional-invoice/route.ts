import { NextRequest, NextResponse } from "next/server";
import { createAdditionalInvoice } from "~/server/invoice-sync";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { jobId, originalInvoiceId } = body;

        if (!jobId || !originalInvoiceId) {
            return NextResponse.json(
                { error: "Job ID and original invoice ID are required" },
                { status: 400 }
            );
        }

        if (typeof jobId !== "number" || typeof originalInvoiceId !== "number") {
            return NextResponse.json(
                { error: "Job ID and original invoice ID must be numbers" },
                { status: 400 }
            );
        }

        const result = await createAdditionalInvoice(jobId, originalInvoiceId);

        return NextResponse.json(result);
    } catch (error) {
        console.error("Error creating additional invoice:", error);
        return NextResponse.json(
            { success: false, error: "Failed to create additional invoice" },
            { status: 500 }
        );
    }
} 