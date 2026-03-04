import { NextRequest, NextResponse } from "next/server";
import { checkBookingInvoiceSync } from "~/server/invoice-sync";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const jobIdParam = searchParams.get("jobId");
        const currentTotalParam = searchParams.get("currentTotal");

        if (!jobIdParam) {
            return NextResponse.json(
                { error: "Missing jobId parameter" },
                { status: 400 }
            );
        }

        const jobId = parseInt(jobIdParam, 10);
        if (isNaN(jobId)) {
            return NextResponse.json(
                { error: "Invalid jobId parameter" },
                { status: 400 }
            );
        }

        let currentTotal: number | undefined;
        if (currentTotalParam) {
            currentTotal = parseFloat(currentTotalParam);
            if (isNaN(currentTotal)) {
                return NextResponse.json(
                    { error: "Invalid currentTotal parameter" },
                    { status: 400 }
                );
            }
        }

        const syncStatus = await checkBookingInvoiceSync(jobId, currentTotal);

        return NextResponse.json(syncStatus);
    } catch (error) {
        console.error("❌ Invoice sync check failed:", error);
        return NextResponse.json(
            { error: "Failed to check invoice sync" },
            { status: 500 }
        );
    }
} 