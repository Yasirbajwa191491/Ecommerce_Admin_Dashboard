import { NextRequest, NextResponse } from 'next/server';
import { decodeId } from '~/lib/utils/idHasher';
import { getAllBookingInvoicesForCustomer } from '~/server/payments';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const operatorId = searchParams.get('operatorId');
        const hashedInvoiceId = searchParams.get('invoiceId');

        if (!operatorId || !hashedInvoiceId) {
            return NextResponse.json(
                { error: 'Missing operatorId or invoiceId' },
                { status: 400 }
            );
        }

        // Decode the invoice ID
        let invoiceId: number;
        try {
            invoiceId = decodeId(hashedInvoiceId);
        } catch (error) {
            return NextResponse.json(
                { error: 'Invalid invoice ID format' },
                { status: 400 }
            );
        }

        // Get all booking invoices
        const bookingInvoices = await getAllBookingInvoicesForCustomer(operatorId, invoiceId);

        // Return information about whether to redirect to bulk payment
        return NextResponse.json({
            hasMultipleUnpaidInvoices: bookingInvoices.hasMultipleUnpaidInvoices,
            unpaidInvoiceCount: bookingInvoices.summary.invoiceCount,
            totalDueAmount: bookingInvoices.summary.totalDueAmount,
            invoices: bookingInvoices.invoices.map(inv => ({
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
                dueAmount: inv.dueAmount,
                status: inv.status
            })),
            // Include bulk payment URL if multiple invoices
            bulkPaymentUrl: bookingInvoices.hasMultipleUnpaidInvoices
                ? `/customer/payment/${operatorId}/bulk/${bookingInvoices.invoices.map(inv => inv.id).join(',')}`
                : null,
            summary: bookingInvoices.summary
        });

    } catch (error) {
        console.error('Error checking booking invoices:', error);

        // Return appropriate error responses
        if (error instanceof Error) {
            if (error.message.includes('not found')) {
                return NextResponse.json(
                    { error: error.message },
                    { status: 404 }
                );
            }

            return NextResponse.json(
                { error: error.message },
                { status: 400 }
            );
        }

        return NextResponse.json(
            { error: 'Failed to check booking invoices' },
            { status: 500 }
        );
    }
} 