"use client";

import { useEffect, useState } from "react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { DateDisplay } from "~/components/ui/date-display";
import { decodeId } from "~/lib/utils/idHasher";
import { getInvoicePaymentDetailsForCustomer } from "~/server/payments";

type PaymentDetails = {
    invoice: {
        id: number;
        invoiceNumber: string;
        totalAmount: number;
        paidAmount: number;
        dueAmount: number;
        dueDate: Date | null;
        status: "Unpaid" | "Paid" | "Part Paid" | "Overpaid" | "Voided" | "Credit";
        requiredDeposit: boolean;
        createdAt: Date;
    };
    operatorSettings: {
        currency: string;
        stripePublishableKey: string | null;
        wonderfulApiKey: string | null;
        depositRequired: boolean | null;
        depositType: string | null;
        depositFixedAmount: string | null;
        depositPercentage: string | null;
        companyName: string | null;
        logoUrl: string | null;
    };
};

export default function PaymentSuccessPage({
    params
}: {
    params: Promise<{ operatorId: string; invoice: string }>
}) {
    const [resolvedParams, setResolvedParams] = useState<{ operatorId: string; invoice: string } | null>(null);
    const [details, setDetails] = useState<PaymentDetails | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [paymentConfirmed, setPaymentConfirmed] = useState(false);

    // Await params
    useEffect(() => {
        params.then(setResolvedParams);
    }, [params]);

    // Check for payment intent in URL and confirm payment if needed
    useEffect(() => {
        if (!resolvedParams) return;

        const urlParams = new URLSearchParams(window.location.search);
        const redirectStatus = urlParams.get('redirect_status');
        const paymentIntent = urlParams.get('payment_intent');
        const paymentStatus = urlParams.get('payment_status');

        if ((redirectStatus === 'succeeded' || paymentStatus === 'succeeded') && paymentIntent) {
            // Determine which payment method was used
            const isStripe = redirectStatus === 'succeeded';
            const endpoint = isStripe ? '/api/payments/confirm' : '/api/payments/wonderful-confirm';

            fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    paymentIntentId: paymentIntent,
                    operatorId: resolvedParams.operatorId
                })
            })
                .then(response => response.json())
                .then(result => {
                    if (result.success) {
                        setPaymentConfirmed(true);
                        console.log("Payment confirmed successfully");
                    } else {
                        console.error("Payment confirmation failed:", result.error);
                    }
                })
                .catch(error => {
                    console.error("Payment confirmation failed:", error);
                })
                .finally(() => {
                    // Clean up the URL by removing the query parameters
                    window.history.replaceState({}, '', window.location.pathname);
                });
        }
    }, [resolvedParams]);

    useEffect(() => {
        if (!resolvedParams) return;

        async function fetchDetails() {
            try {
                if (!resolvedParams) return; // Additional null check

                const decodedInvoiceId = decodeId(resolvedParams.invoice);
                if (!decodedInvoiceId) {
                    throw new Error("Invalid invoice ID");
                }

                const paymentDetails = await getInvoicePaymentDetailsForCustomer(
                    resolvedParams.operatorId,
                    decodedInvoiceId
                );

                if (!paymentDetails || !paymentDetails.invoice) {
                    throw new Error("Invoice not found");
                }

                setDetails(paymentDetails);
            } catch (error) {
                console.error("Failed to fetch payment details:", error);
                // setDetails remains null, which will show the error state
            } finally {
                setIsLoading(false);
            }
        }

        fetchDetails();
    }, [resolvedParams, paymentConfirmed]); // Re-fetch details after payment confirmation

    if (isLoading || !resolvedParams) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-muted/20 p-4">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary mx-auto"></div>
                    <p className="mt-4 text-lg">Loading...</p>
                </div>
            </div>
        );
    }

    if (!details) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-muted/20 p-4">
                <Card className="w-full max-w-2xl">
                    <CardContent className="text-center space-y-4 pt-6">
                        <div className="text-6xl mb-4">❌</div>
                        <h1 className="text-2xl font-bold text-red-600">Payment Details Not Found</h1>
                        <p className="text-muted-foreground">
                            We couldn't find the payment details for this invoice.
                        </p>
                    </CardContent>
                </Card>
            </div>
        );
    }

    const { invoice, operatorSettings } = details;

    // Currency symbol mapping
    const currencySymbols: Record<string, string> = {
        'GBP': '£',
        'EUR': '€',
        'USD': '$',
        'AED': 'د.إ',
        'AUD': 'A$',
        'CAD': 'C$',
        'CHF': 'CHF',
        'CNY': '¥',
        'JPY': '¥',
        'SGD': 'S$'
    };

    const symbol = currencySymbols[operatorSettings.currency] || '£';

    return (
        <div className="flex items-center justify-center min-h-screen bg-muted/20 p-4">
            <Card className="w-full max-w-4xl">
                <CardHeader>
                    {/* Company Header with Logo */}
                    <div className="flex justify-center mb-6">
                        {operatorSettings.logoUrl ? (
                            <img
                                src={operatorSettings.logoUrl}
                                alt={operatorSettings.companyName || 'Company logo'}
                                className="h-24 w-auto max-w-[250px] object-contain"
                                onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.style.display = 'none';
                                }}
                            />
                        ) : operatorSettings.companyName ? (
                            <div className="h-24 w-24 rounded-full bg-primary/10 flex items-center justify-center">
                                <span className="text-2xl font-bold text-primary">
                                    {operatorSettings.companyName.charAt(0).toUpperCase()}
                                </span>
                            </div>
                        ) : null}
                    </div>

                    <CardTitle className="text-center text-green-600 text-2xl">
                        ✅ Payment Successful!
                    </CardTitle>
                </CardHeader>

                <CardContent className="space-y-6">
                    {/* Success Message */}
                    <div className="text-center space-y-2">
                        <p className="text-lg">Your payment has been processed successfully.</p>
                        <p className="text-sm text-muted-foreground">
                            You will receive a confirmation email shortly.
                        </p>
                    </div>

                    {/* Payment Details */}
                    <div className="bg-muted/50 rounded-lg p-6 space-y-4">
                        <h3 className="font-semibold text-lg">Payment Details</h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Invoice Number:</span>
                                    <span className="font-medium">{invoice.invoiceNumber}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Status:</span>
                                    <Badge variant={invoice.status === 'Paid' ? 'default' : 'secondary'}>
                                        {invoice.status}
                                    </Badge>
                                </div>
                                {invoice.dueDate && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Due Date:</span>
                                        <DateDisplay date={invoice.dueDate} />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Total Amount:</span>
                                    <span className="font-medium">{symbol}{(invoice.totalAmount / 100).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Paid Amount:</span>
                                    <span className="font-medium text-green-600">{symbol}{(invoice.paidAmount / 100).toFixed(2)}</span>
                                </div>
                                {invoice.dueAmount > 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Remaining:</span>
                                        <span className="font-medium">{symbol}{(invoice.dueAmount / 100).toFixed(2)}</span>
                                    </div>
                                )}
                            </div>
                        </div>


                    </div>

                    {/* Next Steps */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <h4 className="font-semibold text-blue-900 mb-2">What happens next?</h4>
                        <ul className="text-sm text-blue-800 space-y-1">
                            <li>• You will receive an email confirmation within a few minutes</li>
                            <li>• Your payment will be processed and applied to your invoice</li>
                            {invoice.dueAmount > 0 && (
                                <li>• If you have a remaining balance, you can make additional payments anytime</li>
                            )}
                            <li>• For questions about your payment, please contact {operatorSettings.companyName || 'the company'} directly</li>
                        </ul>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Button
                            onClick={() => window.print()}
                            variant="outline"
                            size="lg"
                        >
                            Print Receipt
                        </Button>
                        <Button
                            onClick={() => window.close()}
                            size="lg"
                        >
                            Close Window
                        </Button>
                    </div>

                    {/* Contact Information */}
                    <div className="text-center text-sm text-muted-foreground border-t pt-4">
                        <p>
                            Need help? Contact {operatorSettings.companyName || 'customer support'} for assistance.
                        </p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
} 