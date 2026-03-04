import { NextRequest, NextResponse } from "next/server";
import { voidAndRecreateInvoice } from "~/server/invoice-sync";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { jobId, oldInvoiceId } = body;

        if (!jobId || !oldInvoiceId) {
            return NextResponse.json(
                { error: "Job ID and old invoice ID are required" },
                { status: 400 }
            );
        }

        if (typeof jobId !== "number" || typeof oldInvoiceId !== "number") {
            return NextResponse.json(
                { error: "Job ID and old invoice ID must be numbers" },
                { status: 400 }
            );
        }

        const result = await voidAndRecreateInvoice(jobId, oldInvoiceId);

        return NextResponse.json(result);
    } catch (error) {
        console.error("Error voiding and recreating invoice:", error);
        return NextResponse.json(
            { success: false, error: "Failed to void and recreate invoice" },
            { status: 500 }
        );
    }
} 