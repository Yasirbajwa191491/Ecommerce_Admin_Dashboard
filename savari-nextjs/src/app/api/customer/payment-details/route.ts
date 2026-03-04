import { NextRequest, NextResponse } from 'next/server';
import { getPublicOperatorSettings } from '~/server/operator_settings';
import { getInvoicePaymentDetailsForCustomer } from '~/server/payments';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const operatorId = searchParams.get('operatorId');
        const invoiceId = searchParams.get('invoiceId');

        if (!operatorId || !invoiceId) {
            return NextResponse.json(
                { error: 'Missing operatorId or invoiceId' },
                { status: 400 }
            );
        }

        const invoiceIdNumber = parseInt(invoiceId, 10);
        if (isNaN(invoiceIdNumber)) {
            return NextResponse.json(
                { error: 'Invalid invoiceId' },
                { status: 400 }
            );
        }

        console.log(`Fetching payment details for operator: ${operatorId}, invoice: ${invoiceIdNumber}`);

        let paymentData;
        let operatorData;

        try {
            [paymentData, operatorData] = await Promise.all([
                getInvoicePaymentDetailsForCustomer(operatorId, invoiceIdNumber),
                getPublicOperatorSettings(operatorId)
            ]);
        } catch (error) {
            console.error('Failed to fetch payment or operator data:', error);

            // Check if it's a specific known issue
            if (error instanceof Error) {
                if (error.message.includes('Invoice not found')) {
                    return NextResponse.json(
                        { error: 'Invoice not found' },
                        { status: 404 }
                    );
                }
                if (error.message.includes('Operator settings not found')) {
                    console.log('Operator settings not found, creating minimal response...');

                    // Get just the invoice data directly from database
                    try {
                        const { eq, and } = await import('drizzle-orm');
                        const { db } = await import('~/db/drizzle');
                        const { invoices } = await import('~/db/schema/invoice-schema');

                        const invoiceResult = await db
                            .select({
                                id: invoices.id,
                                invoiceNumber: invoices.invoiceNumber,
                                totalAmount: invoices.totalAmount,
                                paidAmount: invoices.paidAmount,
                                dueAmount: invoices.dueAmount,
                                status: invoices.status,
                                requiredDeposit: invoices.requiredDeposit,
                                createdAt: invoices.createdAt,
                                dueDate: invoices.dueDate,
                            })
                            .from(invoices)
                            .where(and(eq(invoices.id, invoiceIdNumber), eq(invoices.operatorId, operatorId)))
                            .limit(1);

                        if (!invoiceResult[0]) {
                            return NextResponse.json(
                                { error: 'Invoice not found' },
                                { status: 404 }
                            );
                        }

                        // Create minimal payment data with no payment methods
                        paymentData = {
                            invoice: invoiceResult[0],
                            operatorSettings: {
                                stripePublishableKey: null,
                                stripeActive: false,
                                stripeConnected: false,
                                wonderfulApiKey: null,
                                wonderfulActive: false,
                                wonderfulConnected: false,
                                depositRequired: false,
                                depositType: null,
                                depositFixedAmount: null,
                                depositPercentage: null,
                                companyName: 'Transport Service',
                                logoUrl: null,
                                bankDetails: null,
                                currency: 'GBP'
                            }
                        };

                        // Use minimal operator data
                        operatorData = {
                            companyName: 'Transport Service',
                            logoUrl: null,
                            phone: '',
                            email: null
                        };

                    } catch (dbError) {
                        console.error('Failed to fetch invoice directly:', dbError);
                        return NextResponse.json(
                            { error: 'Invoice not found' },
                            { status: 404 }
                        );
                    }
                } else {
                    throw error; // Re-throw if it's not a known issue
                }
            } else {
                throw error; // Re-throw if it's not an Error instance
            }
        }

        console.log('Payment data received:', !!paymentData);
        console.log('Operator data received:', !!operatorData);

        // Ensure we have valid payment data (operator data can be minimal)
        if (!paymentData) {
            return NextResponse.json(
                { error: 'Payment data not found for this invoice' },
                { status: 404 }
            );
        }

        // operatorData should always be set by now (either real or minimal)
        const result = {
            ...paymentData,
            operator: {
                companyName: operatorData?.companyName || 'Transport Service',
                logoUrl: operatorData?.logoUrl || null,
                phone: operatorData?.phone || '',
                email: operatorData?.email || null
            }
        };

        return NextResponse.json(result);
    } catch (error) {
        console.error('Payment details API error:', error);

        // Log more detailed error information for debugging
        if (error instanceof Error) {
            console.error('Error name:', error.name);
            console.error('Error message:', error.message);
            console.error('Error stack:', error.stack);
        }

        return NextResponse.json(
            {
                error: error instanceof Error ? error.message : 'Failed to load payment details',
                details: process.env.NODE_ENV === 'development' ? error : undefined
            },
            { status: 500 }
        );
    }
} 