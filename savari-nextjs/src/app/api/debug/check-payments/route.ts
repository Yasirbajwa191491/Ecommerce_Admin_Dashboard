import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "~/db/drizzle";
import { invoices } from "~/db/schema/invoice-schema";
import { payments } from "~/db/schema/payment-schema";

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const invoiceId = searchParams.get('invoiceId');

        if (!invoiceId) {
            return NextResponse.json({ error: "invoiceId is required" }, { status: 400 });
        }

        // Get invoice details
        const invoice = await db
            .select({
                id: invoices.id,
                totalAmount: invoices.totalAmount,
                paidAmount: invoices.paidAmount,
                dueAmount: invoices.dueAmount,
                status: invoices.status,
            })
            .from(invoices)
            .where(eq(invoices.id, Number(invoiceId)))
            .limit(1);

        if (!invoice.length) {
            return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
        }

        // Get all payment records for this invoice
        const paymentRecords = await db
            .select({
                id: payments.id,
                amount: payments.amount,
                status: payments.status,
                stripeIntentId: payments.stripeIntentId,
                paymentDate: payments.paymentDate,
            })
            .from(payments)
            .where(eq(payments.invoiceId, Number(invoiceId)));

        // Calculate total paid from payment records
        const totalPaidFromPayments = paymentRecords
            .filter(p => p.status === "succeeded")
            .reduce((sum, p) => sum + p.amount, 0);

        return NextResponse.json({
            success: true,
            invoice: invoice[0],
            paymentRecords,
            totalPaidFromPayments,
            paymentCount: paymentRecords.length,
            succeededPaymentCount: paymentRecords.filter(p => p.status === "succeeded").length,
        });
    } catch (error) {
        return NextResponse.json(
            { error: "Failed to check payments" },
            { status: 500 }
        );
    }
} 