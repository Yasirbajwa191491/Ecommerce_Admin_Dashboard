"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { createInvoiceIntentAction } from "~/app/server/invoiceIntent";
import { createWonderfulIntentAction } from "~/app/server/wonderfulIntent";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Label } from "~/components/ui/label";
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group";
import { decodeId } from "~/lib/utils/idHasher";
import { getPaymentReturnUrl } from "~/lib/utils/payment-urls";
import type { InvoiceStatus } from "~/db/schema/invoice-schema";
// Server functions now called via API routes

type PaymentDetails = {
    invoice: {
        id: number;
        invoiceNumber: string;
        totalAmount: number;
        paidAmount: number;
        dueAmount: number;
        status: InvoiceStatus;
        requiredDeposit: boolean;
        createdAt: Date;
        dueDate: Date | null;
    };
    operatorSettings: {
        stripePublishableKey: string | null;
        stripeActive: boolean | null;
        stripeConnected: boolean | null;
        wonderfulApiKey: string | null;
        wonderfulActive: boolean | null;
        wonderfulConnected: boolean | null;
        depositRequired: boolean | null;
        depositType: string | null;
        depositFixedAmount: number | null;
        depositPercentage: number | null;
        bankDetails: string | null;
        currency: string | null;
    };
    operator: {
        companyName: string;
        logoUrl: string | null;
        phone: string;
        email: string | null;
    } | null;
};

function StripeCheckoutForm({
    amountToPay,
    paymentOption,
    currency,
    onPaymentSuccess
}: {
    amountToPay: number;
    paymentOption: string;
    currency: string;
    onPaymentSuccess: () => void;
}) {
    const stripe = useStripe();
    const elements = useElements();
    const [loading, setLoading] = useState(false);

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
        'SGD': 'S$',
        'gbp': '£',
        'eur': '€',
        'usd': '$',
        'aed': 'د.إ',
        'aud': 'A$',
        'cad': 'C$',
        'chf': 'CHF',
        'cny': '¥',
        'jpy': '¥',
        'sgd': 'S$'
    };

    const symbol = currencySymbols[currency] || '£';

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (!stripe || !elements) return;
        setLoading(true);

        const { error } = await stripe.confirmPayment({
            elements,
            confirmParams: {
                return_url: getPaymentReturnUrl(window.location.pathname, true),
            },
        });

        if (error) {
            toast.error(error.message);
            setLoading(false);
        }
    }

    return (
        <div className="space-y-6">
            {/* Payment Summary - Mobile Optimized */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-gray-900 text-lg">Payment Summary</h3>
                    <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                </div>

                <div className="space-y-3">
                    <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600">Payment Type:</span>
                        <span className="font-medium text-gray-900">{paymentOption === 'full' ? 'Full Payment' : 'Deposit Payment'}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-t border-blue-200">
                        <span className="text-gray-600">Amount:</span>
                        <span className="font-bold text-xl text-gray-900">{symbol}{(amountToPay / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600">Method:</span>
                        <div className="flex items-center space-x-2">
                            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none">
                                <rect x="2" y="4" width="20" height="16" rx="2" fill="#635BFF" />
                                <path d="M8 10.5C8 9.67 8.67 9 9.5 9H11.5C12.33 9 13 9.67 13 10.5S12.33 12 11.5 12H9.5C8.67 12 8 11.33 8 10.5Z" fill="white" />
                                <path d="M8 13.5C8 14.33 8.67 15 9.5 15H11.5C12.33 15 13 14.33 13 13.5S12.33 12 11.5 12H9.5C8.67 12 8 12.67 8 13.5Z" fill="white" />
                            </svg>
                            <span className="font-medium text-gray-900">Card Payment</span>
                        </div>
                    </div>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                {/* Payment Element */}
                <div className="space-y-2">
                    <Label className="text-base font-medium text-gray-900">Payment Details</Label>
                    <div className="border border-gray-200 rounded-xl p-4 bg-white">
                        <PaymentElement options={{
                            layout: 'accordion',
                            defaultValues: {
                                billingDetails: {
                                    name: '',
                                    email: '',
                                }
                            }
                        }} />
                    </div>
                </div>

                {/* Submit Button - Mobile Optimized */}
                <div className="pt-4">
                    <Button
                        type="submit"
                        disabled={loading || !stripe}
                        className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-gray-400 disabled:to-gray-500 rounded-xl shadow-lg"
                    >
                        {loading ? (
                            <div className="flex items-center space-x-2">
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                                <span>Processing Payment...</span>
                            </div>
                        ) : (
                            <div className="flex items-center justify-center space-x-2">
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                                <span>Pay {symbol}{(amountToPay / 100).toFixed(2)} Securely</span>
                            </div>
                        )}
                    </Button>
                </div>
            </form>
        </div>
    );
}

function WonderfulCheckoutForm({
    amountToPay,
    paymentOption,
    paymentIntentId,
    paymentUrl,
    currency,
    onPaymentSuccess
}: {
    amountToPay: number;
    paymentOption: string;
    paymentIntentId: string;
    paymentUrl: string;
    currency: string;
    onPaymentSuccess: () => void;
}) {
    const [loading, setLoading] = useState(false);

    // Currency symbol mapping
    const currencySymbols: Record<string, string> = {
        'GBP': '£',
        'EUR': '€',
        'USD': '$',
        'gbp': '£',
        'eur': '€',
        'usd': '$'
    };

    const symbol = currencySymbols[currency] || '£';

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);

        if (!paymentUrl) {
            toast.error('Payment URL not available. Please try again.');
            setLoading(false);
            return;
        }

        // Redirect to online bank payment page using the server-generated URL
        window.location.href = paymentUrl;
    }

    return (
        <div className="space-y-6">
            {/* Payment Summary - Mobile Optimized */}
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-4 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-gray-900 text-lg">Payment Summary</h3>
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                        </svg>
                    </div>
                </div>

                <div className="space-y-3">
                    <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600">Payment Type:</span>
                        <span className="font-medium text-gray-900">{paymentOption === 'full' ? 'Full Payment' : 'Deposit Payment'}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-t border-green-200">
                        <span className="text-gray-600">Amount:</span>
                        <span className="font-bold text-xl text-gray-900">{symbol}{(amountToPay / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center py-2">
                        <span className="text-gray-600">Method:</span>
                        <div className="flex items-center space-x-2">
                            <div className="w-6 h-6 bg-green-600 rounded flex items-center justify-center">
                                <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                                </svg>
                            </div>
                            <span className="font-medium text-gray-900">Bank Transfer</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bank Payment Information */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 sm:p-6">
                <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                    <h3 className="font-semibold text-blue-900 text-lg">Secure Bank Payment</h3>
                </div>
                <p className="text-blue-800 leading-relaxed">
                    You'll be securely redirected to your bank's payment page to complete this transaction. Your payment is protected by bank-level security.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="pt-4">
                <Button
                    type="submit"
                    disabled={loading}
                    className="w-full h-14 text-lg font-semibold bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 disabled:from-gray-400 disabled:to-gray-500 rounded-xl shadow-lg"
                >
                    {loading ? (
                        <div className="flex items-center space-x-2">
                            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" />
                            <span>Redirecting to Bank...</span>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center space-x-2">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <span>Continue to Bank Payment</span>
                        </div>
                    )}
                </Button>
            </form>
        </div>
    );
}

export default function CustomerPaymentPage({ params }: { params: Promise<{ operatorId: string; invoice: string }> }) {
    const [resolvedParams, setResolvedParams] = useState<{ operatorId: string; invoice: string } | null>(null);
    const [details, setDetails] = useState<PaymentDetails | null>(null);
    const [paymentOption, setPaymentOption] = useState("full");
    const [paymentMethod, setPaymentMethod] = useState<string>("stripe");
    const [clientSecret, setClientSecret] = useState<string | null>(null);
    const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);
    const [wonderfulPaymentIntentId, setWonderfulPaymentIntentId] = useState<string | null>(null);
    const [wonderfulPaymentUrl, setWonderfulPaymentUrl] = useState<string | null>(null);
    const [isPreparingPayment, startTransition] = useTransition();
    const [isLoading, setIsLoading] = useState(true);
    const [amountToPay, setAmountToPay] = useState(0);
    const [paymentSuccess, setPaymentSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Check for successful payment in URL parameters
    useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const redirectStatus = urlParams.get('redirect_status');
        const paymentIntent = urlParams.get('payment_intent');
        const paymentStatus = urlParams.get('payment_status');

        if ((redirectStatus === 'succeeded' || paymentStatus === 'succeeded') && paymentIntent && resolvedParams) {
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
                        setPaymentSuccess(true);
                        toast.success("Payment processed successfully!");
                    } else {
                        toast.error("Payment confirmation failed. Please contact support.");
                    }
                })
                .catch(error => {
                    toast.error("Payment confirmation failed. Please contact support.");
                })
                .finally(() => {
                    window.history.replaceState({}, '', window.location.pathname);
                });
        }
    }, [resolvedParams]);

    // Await params
    useEffect(() => {
        params.then(setResolvedParams);
    }, [params]);

    useEffect(() => {
        if (!resolvedParams) return;

        const { operatorId, invoice: hashedInvoiceId } = resolvedParams;
        const invoiceId = decodeId(hashedInvoiceId);

        if (operatorId && typeof operatorId === 'string' && invoiceId && typeof invoiceId === 'number') {
            // Simple direct payment details loading
            fetch(`/api/customer/payment-details?operatorId=${operatorId}&invoiceId=${invoiceId}`)
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }
                    return response.json();
                })
                .then((data) => {
                    if (data.error) {
                        throw new Error(data.error);
                    }

                    setDetails(data as PaymentDetails);
                    const publishableKey = data.operatorSettings.stripePublishableKey;
                    if (publishableKey && typeof publishableKey === 'string' && publishableKey.trim() !== '' && publishableKey !== '0') {
                        setStripePromise(loadStripe(publishableKey));
                    }
                })
                .catch((err: Error) => {
                    setError(err.message || 'Failed to load payment details');
                })
                .finally(() => setIsLoading(false));
        }
    }, [resolvedParams]);

    // Calculate amount to pay when details or payment option changes
    useEffect(() => {
        if (!details) return;

        const { invoice, operatorSettings } = details;
        let calculatedAmount = invoice.dueAmount;

        if (paymentOption === 'deposit' && invoice.requiredDeposit && operatorSettings.depositRequired) {
            if (operatorSettings.depositType === 'Fixed' && operatorSettings.depositFixedAmount) {
                const fixedAmount = parseFloat(operatorSettings.depositFixedAmount.toString()) * 100;
                calculatedAmount = Math.min(invoice.totalAmount, fixedAmount);
            } else if (operatorSettings.depositType === 'Percentage' && operatorSettings.depositPercentage) {
                const percentageValue = parseFloat(operatorSettings.depositPercentage.toString());
                // invoice.totalAmount is already in cents, so calculate percentage correctly
                calculatedAmount = Math.round((invoice.totalAmount * percentageValue) / 100);
            }
        }

        if (calculatedAmount > invoice.dueAmount) {
            calculatedAmount = invoice.dueAmount;
        }

        setAmountToPay(calculatedAmount);
    }, [details, paymentOption]);

    const handlePreparePayment = (method: string) => {
        if (!details || !resolvedParams) return;

        // Check if invoice is already paid
        if (details.invoice.status === 'Paid' || details.invoice.dueAmount <= 0) {
            toast.error('This invoice has already been paid in full. Please refresh the page to see the latest status.');
            window.location.reload();
            return;
        }

        // Check if invoice is voided
        if ((details.invoice.status as InvoiceStatus) === 'Voided') {
            toast.error('This invoice has been voided and is no longer available for payment.');
            return;
        }

        // Additional validation before attempting payment
        if (method === 'stripe' && !hasStripe) {
            toast.error('Card payment is not available. Please contact support for assistance.');
            return;
        }

        if (method === 'wonderful' && !hasWonderful) {
            toast.error('Bank payment is not available. Please contact support for assistance.');
            return;
        }

        setPaymentMethod(method);
        startTransition(async () => {
            try {
                const { operatorId, invoice: hashedInvoiceId } = resolvedParams;
                if (operatorId && typeof operatorId === 'string') {
                    if (method === 'stripe') {
                        const result = await createInvoiceIntentAction(operatorId, hashedInvoiceId, amountToPay);

                        // Handle the new error response format
                        if (!result.success) {
                            let errorMessage = result.error || 'Failed to create payment intent';

                            // Handle specific error cases with user-friendly messages
                            if (errorMessage.includes('already paid')) {
                                errorMessage = 'This invoice has already been paid in full. Please refresh the page to see the latest status.';
                                // Optionally refresh the page data
                                window.location.reload();
                            } else if (errorMessage.includes('not found')) {
                                errorMessage = 'Invoice not found. Please check the invoice link and try again.';
                            } else if (errorMessage.includes('voided')) {
                                errorMessage = 'This invoice has been voided and is no longer available for payment.';
                            } else if (errorMessage.includes('greater than')) {
                                errorMessage = 'Payment amount cannot be greater than the amount due.';
                            } else if (errorMessage.includes('not configured') || errorMessage.includes('keys not configured')) {
                                errorMessage = 'Card payment is temporarily unavailable. Please try bank payment or contact support.';
                            }

                            toast.error(errorMessage);
                            return;
                        }

                        // Handle successful response
                        setClientSecret(result.clientSecret || null);
                    } else if (method === 'wonderful') {
                        const result = await createWonderfulIntentAction(operatorId, hashedInvoiceId, amountToPay);

                        if (!result.success) {
                            // Show user-friendly error messages for common issues
                            let errorMessage = result.error || 'Failed to create payment intent';
                            if (errorMessage.includes('not configured') || errorMessage.includes('disabled')) {
                                errorMessage = 'Bank payment is temporarily unavailable. Please try card payment or contact support.';
                            }
                            toast.error(errorMessage);
                            return;
                        }

                        setWonderfulPaymentIntentId(result.paymentIntentId);
                        setWonderfulPaymentUrl(result.paymentUrl);
                    }
                }
            } catch (error) {
                // Enhanced error handling with user-friendly messages
                let errorMessage = (error as Error).message;

                if (errorMessage.includes('not configured') || errorMessage.includes('keys not configured')) {
                    if (method === 'stripe') {
                        errorMessage = 'Card payment is temporarily unavailable. Please try bank payment or contact support.';
                    } else if (method === 'wonderful') {
                        errorMessage = 'Bank payment is temporarily unavailable. Please try card payment or contact support.';
                    }
                } else if (errorMessage.includes('disabled')) {
                    errorMessage = 'This payment method is temporarily unavailable. Please try another payment method or contact support.';
                }

                toast.error(errorMessage);
            }
        });
    };

    const handlePaymentSuccess = () => {
        setPaymentSuccess(true);
        toast.success("Payment processed successfully!");
    };

    if (isLoading || !resolvedParams) return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4">
            <div className="text-center bg-white rounded-2xl p-8 shadow-xl border border-gray-200">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent mx-auto mb-6"></div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Loading Payment</h3>
                <p className="text-gray-600">Setting up your secure payment...</p>
            </div>
        </div>
    );

    if (error) return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-50 to-red-100 p-4">
            <div className="text-center max-w-md bg-white rounded-2xl p-8 shadow-xl border border-red-200">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                </div>
                <h2 className="text-xl font-semibold mb-4 text-gray-900">Payment Error</h2>
                <p className="text-gray-600 mb-6 leading-relaxed">{error}</p>
                <Button onClick={() => window.location.reload()} className="w-full">
                    Try Again
                </Button>
            </div>
        </div>
    );

    if (!details) return (
        <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4">
            <div className="text-center max-w-md bg-white rounded-2xl p-8 shadow-xl border border-gray-200">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
                    <svg className="w-8 h-8 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                </div>
                <h2 className="text-xl font-semibold mb-4 text-gray-900">Invoice Not Found</h2>
                <p className="text-gray-600 mb-6 leading-relaxed">The invoice you're looking for doesn't exist or may have been removed.</p>
                <Button onClick={() => window.close()} variant="outline" className="w-full">
                    Close Window
                </Button>
            </div>
        </div>
    );

    const { invoice, operatorSettings, operator } = details;

    // Check if invoice is voided
    if (invoice?.status === "Voided") {
        // Currency symbol mapping for voided invoice display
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
            'SGD': 'S$',
            'gbp': '£',
            'eur': '€',
            'usd': '$',
            'aed': 'د.إ',
            'aud': 'A$',
            'cad': 'C$',
            'chf': 'CHF',
            'cny': '¥',
            'jpy': '¥',
            'sgd': 'S$'
        };
        const symbol = currencySymbols[operatorSettings.currency || 'GBP'] || '£';

        return (
            <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-red-50 to-red-100 p-4">
                <Card className="w-full max-w-2xl bg-white shadow-xl border border-red-200">
                    <CardHeader className="text-center pb-6">
                        {/* Company Header with Logo */}
                        <div className="flex justify-center mb-6">
                            {operator?.logoUrl ? (
                                <img
                                    src={operator.logoUrl}
                                    alt={operator.companyName || 'Company logo'}
                                    className="h-20 w-auto max-w-[200px] object-contain"
                                    onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.onerror = null;
                                        target.style.display = 'none';

                                        const fallback = document.createElement('div');
                                        fallback.className =
                                            'h-20 w-20 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-2xl font-semibold border';
                                        fallback.textContent = operator?.companyName?.charAt(0).toUpperCase() || 'O';

                                        target.parentNode?.insertBefore(fallback, target.nextSibling);
                                    }}
                                />
                            ) : (
                                <div className="h-20 w-20 rounded-full bg-gray-200 flex items-center justify-center">
                                    <span className="text-2xl font-semibold">
                                        {operator?.companyName?.charAt(0).toUpperCase() || 'O'}
                                    </span>
                                </div>
                            )}
                        </div>

                        <CardTitle className="text-center text-red-600 text-2xl">Invoice Voided</CardTitle>
                    </CardHeader>
                    <CardContent className="text-center space-y-6 p-6">
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728" />
                            </svg>
                        </div>

                        <h3 className="text-xl font-semibold text-gray-900">Payment Not Available</h3>

                        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                            <p className="text-red-800 font-medium mb-2">Invoice #{invoice.invoiceNumber} has been voided</p>
                            <p className="text-red-700 text-sm leading-relaxed">This invoice has been voided and is no longer available for payment. Please contact {operator?.companyName || 'the company'} if you have any questions.</p>
                        </div>

                        {/* Invoice Details */}
                        <div className="bg-gray-50 rounded-xl p-4">
                            <h4 className="font-semibold mb-4 text-gray-900">Invoice Details</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                                <div className="text-left">
                                    <span className="font-medium text-gray-600">Invoice #:</span>
                                    <div className="text-gray-900">{invoice.invoiceNumber}</div>
                                </div>
                                <div className="text-left">
                                    <span className="font-medium text-gray-600">Status:</span>
                                    <div>
                                        <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
                                            {invoice.status}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-left">
                                    <span className="font-medium text-gray-600">Original Amount:</span>
                                    <div className="text-gray-900">{symbol}{(invoice.totalAmount / 100).toFixed(2)}</div>
                                </div>
                                <div className="text-left">
                                    <span className="font-medium text-gray-600">Issue Date:</span>
                                    <div className="text-gray-900">{new Date(invoice.createdAt).toLocaleDateString()}</div>
                                </div>
                            </div>
                        </div>

                        {/* Contact Information */}
                        {operator && (
                            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                                <h4 className="font-semibold text-blue-900 mb-3">Need Help?</h4>
                                <div className="text-sm text-blue-800 space-y-2">
                                    {operator.phone && (
                                        <div className="flex items-center justify-center space-x-2">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                            </svg>
                                            <span>{operator.phone}</span>
                                        </div>
                                    )}
                                    {operator.email && (
                                        <div className="flex items-center justify-center space-x-2">
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                            </svg>
                                            <span>{operator.email}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        <Button
                            onClick={() => window.close()}
                            className="w-full h-12"
                            variant="outline"
                        >
                            Close Window
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Check payment method availability
    const showDepositOption = invoice.requiredDeposit && invoice.paidAmount === 0 && operatorSettings.depositRequired;

    // Check if invoice is fully paid or voided
    const isInvoicePaid = invoice.status === 'Paid' || invoice.dueAmount <= 0;
    const isInvoiceVoided = (invoice.status as InvoiceStatus) === 'Voided';
    const canMakePayment = !isInvoicePaid && !isInvoiceVoided;

    // More strict payment method availability checks to match server function requirements
    const hasStripe = operatorSettings.stripePublishableKey &&
        operatorSettings.stripeActive &&
        operatorSettings.stripeConnected &&
        operatorSettings.stripePublishableKey.trim() !== '' &&
        operatorSettings.stripePublishableKey !== '0';

    const hasWonderful = operatorSettings.wonderfulApiKey &&
        operatorSettings.wonderfulActive &&
        operatorSettings.wonderfulConnected &&
        operatorSettings.wonderfulApiKey.trim() !== '' &&
        operatorSettings.wonderfulApiKey !== '0';

    const hasBankTransfer = operatorSettings.bankDetails && operatorSettings.bankDetails.trim() !== '';
    // Always show manual bank transfer as fallback if no other methods are available
    const showManualBankTransfer = hasBankTransfer || (!hasStripe && !hasWonderful);
    const hasAnyPaymentMethod = hasStripe || hasWonderful || showManualBankTransfer;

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
        'SGD': 'S$',
        'gbp': '£',
        'eur': '€',
        'usd': '$',
        'aed': 'د.إ',
        'aud': 'A$',
        'cad': 'C$',
        'chf': 'CHF',
        'cny': '¥',
        'jpy': '¥',
        'sgd': 'S$'
    };

    const symbol = currencySymbols[operatorSettings.currency || 'GBP'] || '£';

    // Show success state if payment was successful
    if (paymentSuccess) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 p-4">
                <Card className="w-full max-w-2xl bg-white shadow-xl border border-green-200">
                    <CardHeader className="text-center pb-6">
                        {/* Company Header with Logo */}
                        <div className="flex flex-col items-center mb-6">
                            {operator?.logoUrl ? (
                                <img
                                    src={operator.logoUrl}
                                    alt={operator.companyName || 'Company logo'}
                                    className="h-20 w-auto max-w-[200px] object-contain mb-3"
                                    onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.onerror = null;
                                        target.style.display = 'none';

                                        const fallback = document.createElement('div');
                                        fallback.className =
                                            'h-20 w-20 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-2xl font-semibold border mb-3';
                                        fallback.textContent = operator?.companyName?.charAt(0).toUpperCase() || 'O';

                                        target.parentNode?.insertBefore(fallback, target.nextSibling);
                                    }}
                                />
                            ) : (
                                <div className="h-20 w-20 rounded-full bg-gray-200 flex items-center justify-center mb-3">
                                    <span className="text-2xl font-semibold">
                                        {operator?.companyName?.charAt(0).toUpperCase() || 'O'}
                                    </span>
                                </div>
                            )}
                            {operator?.companyName && (
                                <h2 className="text-lg font-semibold text-gray-800">{operator.companyName}</h2>
                            )}
                        </div>

                        <CardTitle className="text-center text-green-600 text-2xl">Payment Successful!</CardTitle>
                    </CardHeader>
                    <CardContent className="text-center space-y-6 p-6">
                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                            </svg>
                        </div>

                        <div>
                            <h3 className="text-xl font-semibold text-gray-900 mb-2">Thank you for your payment!</h3>
                            <p className="text-gray-600 leading-relaxed">
                                Your payment has been processed successfully. You will receive a confirmation email shortly.
                            </p>
                        </div>

                        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                            <p className="text-green-800 text-sm">
                                If you have any questions about your payment, please contact {operator?.companyName || 'us'} using the details below.
                            </p>
                        </div>

                        <Button
                            onClick={() => window.close()}
                            className="w-full h-12"
                            variant="outline"
                        >
                            Close Window
                        </Button>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
            {/* Mobile-Optimized Header */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
                <div className="max-w-2xl mx-auto px-4 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                            {operator?.logoUrl ? (
                                <img
                                    src={operator.logoUrl}
                                    alt={operator.companyName || 'Company logo'}
                                    className="h-10 w-auto max-w-[120px] object-contain"
                                    onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.onerror = null;
                                        target.style.display = 'none';

                                        const fallback = document.createElement('div');
                                        fallback.className =
                                            'h-10 w-10 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-lg font-semibold border';
                                        fallback.textContent = operator?.companyName?.charAt(0).toUpperCase() || 'O';

                                        target.parentNode?.insertBefore(fallback, target.nextSibling);
                                    }}
                                />
                            ) : (
                                <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                                    <span className="text-lg font-semibold">
                                        {operator?.companyName?.charAt(0).toUpperCase() || 'O'}
                                    </span>
                                </div>
                            )}
                            <div>
                                <h1 className="font-semibold text-gray-900">Secure Payment</h1>
                                {operator?.companyName && (
                                    <p className="text-sm text-gray-600">{operator.companyName}</p>
                                )}
                            </div>
                        </div>
                        <div className="flex items-center space-x-1 text-green-600">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                            <span className="text-sm font-medium">SSL Secured</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-2xl mx-auto p-3 sm:p-4 space-y-4 sm:space-y-6 pb-8">
                {/* Invoice Summary Card */}
                <Card className="bg-white shadow-xl border-0 rounded-2xl sm:rounded-3xl overflow-hidden">
                    <CardHeader className="bg-gradient-to-br from-blue-500 via-blue-600 to-indigo-600 text-white relative overflow-hidden p-4 sm:p-6">
                        {/* Background Pattern */}
                        <div className="absolute inset-0 opacity-10">
                            <svg width="100%" height="100%" viewBox="0 0 100 100" className="fill-current">
                                <defs>
                                    <pattern id="grid" width="8" height="8" patternUnits="userSpaceOnUse">
                                        <path d="M 8 0 L 0 0 0 8" fill="none" stroke="currentColor" strokeWidth="0.5" />
                                    </pattern>
                                </defs>
                                <rect width="100%" height="100%" fill="url(#grid)" />
                            </svg>
                        </div>

                        <div className="relative z-10">
                            {/* Mobile Layout - Stacked */}
                            <div className="flex flex-col space-y-3 sm:hidden">
                                <div className="flex items-center space-x-3">
                                    <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center backdrop-blur-sm">
                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="text-lg font-bold text-white">Invoice Summary</h3>
                                        <p className="text-blue-100 text-xs">Payment details overview</p>
                                    </div>
                                </div>

                                {/* Status Badge - Mobile */}
                                <div className="flex justify-center">
                                    <div className={`px-3 py-1.5 rounded-full text-xs font-bold backdrop-blur-sm ${invoice.status === 'Paid' ? 'bg-green-500/90 text-white' :
                                        invoice.status === 'Part Paid' ? 'bg-yellow-500/90 text-white' :
                                            'bg-red-500/90 text-white'
                                        }`}>
                                        {invoice.status === 'Paid' ? '✅ ' : invoice.status === 'Part Paid' ? '⏳ ' : '⚠️ '}
                                        {invoice.status}
                                    </div>
                                </div>
                            </div>

                            {/* Desktop Layout - Side by Side */}
                            <div className="hidden sm:flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                    <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center backdrop-blur-sm">
                                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-bold text-white">Invoice Summary</h3>
                                        <p className="text-blue-100 text-sm">Payment details overview</p>
                                    </div>
                                </div>

                                {/* Status Badge - Desktop */}
                                <div className="flex flex-col items-end">
                                    <div className={`px-4 py-2 rounded-full text-sm font-bold backdrop-blur-sm ${invoice.status === 'Paid' ? 'bg-green-500/90 text-white' :
                                        invoice.status === 'Part Paid' ? 'bg-yellow-500/90 text-white' :
                                            'bg-red-500/90 text-white'
                                        }`}>
                                        {invoice.status === 'Paid' ? '✅ ' : invoice.status === 'Part Paid' ? '⏳ ' : '⚠️ '}
                                        {invoice.status}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </CardHeader>

                    <CardContent className="p-0">
                        {/* Main Amount Display */}
                        <div className="bg-gradient-to-br from-gray-50 to-white p-4 sm:p-6 border-b border-gray-100">
                            <div className="text-center">
                                <p className="text-gray-600 text-sm font-medium mb-2">Amount Due</p>
                                <div className="text-3xl sm:text-4xl font-bold text-gray-900 mb-1">
                                    {symbol}{(invoice.dueAmount / 100).toFixed(2)}
                                </div>
                                <p className="text-gray-500 text-sm">
                                    Total: {symbol}{(invoice.totalAmount / 100).toFixed(2)}
                                </p>
                            </div>
                        </div>

                        {/* Invoice Details Grid */}
                        <div className="p-4 sm:p-6">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                                {/* Invoice Number */}
                                <div className="flex items-start space-x-3">
                                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-gray-600 mb-1">Invoice Number</p>
                                        <p className="text-base sm:text-lg font-bold text-gray-900 truncate">#{invoice.invoiceNumber}</p>
                                    </div>
                                </div>

                                {/* Payment Status */}
                                <div className="flex items-start space-x-3">
                                    <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-gray-600 mb-1">Payment Status</p>
                                        <p className="text-base sm:text-lg font-bold text-gray-900">
                                            {invoice.status === 'Paid' ? 'Completed' : 'Pending Payment'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Payment Progress Bar (if partially paid) */}
                            {invoice.status === 'Part Paid' && (
                                <div className="mt-4 sm:mt-6 p-3 sm:p-4 bg-gradient-to-r from-yellow-50 to-orange-50 rounded-xl border border-yellow-200">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-medium text-yellow-800">Payment Progress</span>
                                        <span className="text-sm font-bold text-yellow-800">
                                            {Math.round(((invoice.totalAmount - invoice.dueAmount) / invoice.totalAmount) * 100)}% Complete
                                        </span>
                                    </div>
                                    <div className="w-full bg-yellow-200 rounded-full h-2">
                                        <div
                                            className="bg-gradient-to-r from-yellow-500 to-orange-500 h-2 rounded-full transition-all duration-300"
                                            style={{ width: `${((invoice.totalAmount - invoice.dueAmount) / invoice.totalAmount) * 100}%` }}
                                        />
                                    </div>
                                    <p className="text-xs text-yellow-700 mt-2">
                                        Paid: {symbol}{((invoice.totalAmount - invoice.dueAmount) / 100).toFixed(2)} •
                                        Remaining: {symbol}{(invoice.dueAmount / 100).toFixed(2)}
                                    </p>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Payment Options */}
                {showDepositOption && (
                    <Card className="bg-white shadow-lg border border-gray-200 rounded-2xl overflow-hidden">
                        <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200 p-4 sm:p-6">
                            <CardTitle className="text-lg sm:text-xl font-semibold text-gray-900">Payment Options</CardTitle>
                            <p className="text-gray-600 text-sm mt-1">Choose how much you'd like to pay now</p>
                        </CardHeader>
                        <CardContent className="p-4 sm:p-6">
                            <RadioGroup value={paymentOption} onValueChange={setPaymentOption} className="space-y-3">
                                {/* Pay Full Amount Option */}
                                <div className={`relative border-2 rounded-xl p-4 transition-all cursor-pointer ${paymentOption === 'full'
                                    ? 'border-blue-300 bg-blue-50 shadow-md'
                                    : 'border-gray-200 bg-white hover:border-gray-300'
                                    }`}>
                                    <div className="flex items-center space-x-3">
                                        <RadioGroupItem value="full" id="full" className="h-5 w-5 mt-0.5" />
                                        <Label htmlFor="full" className="flex-1 cursor-pointer">
                                            <div className="flex items-center justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center space-x-2 mb-1">
                                                        <h4 className="font-semibold text-base text-gray-900">Pay Full Amount</h4>
                                                        <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                                                            🏁 Complete
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-600">Complete your payment in full today</p>
                                                </div>
                                                <div className="text-right ml-3">
                                                    <div className="text-xl font-bold text-gray-900">{symbol}{(invoice.dueAmount / 100).toFixed(2)}</div>
                                                    <div className="text-xs text-green-600 font-medium">Invoice closed</div>
                                                </div>
                                            </div>
                                        </Label>
                                    </div>
                                </div>

                                {/* Pay Deposit Option */}
                                <div className={`relative border-2 rounded-xl p-4 transition-all cursor-pointer ${paymentOption === 'deposit'
                                    ? 'border-amber-300 bg-amber-50 shadow-md'
                                    : 'border-gray-200 bg-white hover:border-gray-300'
                                    }`}>
                                    <div className="flex items-center space-x-3">
                                        <RadioGroupItem value="deposit" id="deposit" className="h-5 w-5 mt-0.5" />
                                        <Label htmlFor="deposit" className="flex-1 cursor-pointer">
                                            <div className="flex items-center justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center space-x-2 mb-1">
                                                        <h4 className="font-semibold text-base text-gray-900">Pay Deposit Only</h4>
                                                        <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full text-xs font-medium">
                                                            💰 Partial
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-gray-600">Secure your booking with a partial payment</p>
                                                </div>
                                                <div className="text-right ml-3">
                                                    <div className="text-xl font-bold text-gray-900">
                                                        {operatorSettings.depositType === 'Fixed' && operatorSettings.depositFixedAmount
                                                            ? `${symbol}${(parseFloat(operatorSettings.depositFixedAmount.toString())).toFixed(2)}`
                                                            : `${symbol}${(Math.round((invoice.totalAmount * (operatorSettings.depositPercentage || 0)) / 100) / 100).toFixed(2)}`}
                                                    </div>
                                                    <div className="text-xs text-amber-600 font-medium">
                                                        {operatorSettings.depositType === 'Fixed'
                                                            ? 'Fixed amount'
                                                            : `${operatorSettings.depositPercentage || 0}% of total`}
                                                    </div>
                                                </div>
                                            </div>
                                        </Label>
                                    </div>
                                </div>
                            </RadioGroup>
                        </CardContent>
                    </Card>
                )}

                {/* Payment Status Warning for Paid/Voided Invoices */}
                {!canMakePayment && (
                    <Card className={`shadow-lg border rounded-2xl ${isInvoicePaid ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                        <CardContent className="p-4 sm:p-6">
                            <div className="flex items-center space-x-3">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isInvoicePaid ? 'bg-green-100' : 'bg-red-100'}`}>
                                    {isInvoicePaid ? (
                                        <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                        </svg>
                                    ) : (
                                        <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728L18.364 5.636M5.636 18.364l12.728-12.728" />
                                        </svg>
                                    )}
                                </div>
                                <div className="flex-1">
                                    <h4 className={`font-semibold ${isInvoicePaid ? 'text-green-800' : 'text-red-800'}`}>
                                        {isInvoicePaid ? 'Invoice Fully Paid' : 'Invoice Voided'}
                                    </h4>
                                    <p className={`text-sm leading-relaxed ${isInvoicePaid ? 'text-green-700' : 'text-red-700'}`}>
                                        {isInvoicePaid
                                            ? 'This invoice has been paid in full. No further payment is required.'
                                            : 'This invoice has been voided and is no longer available for payment.'
                                        }
                                    </p>
                                </div>
                            </div>
                            <div className="mt-4">
                                <Button
                                    onClick={() => window.location.reload()}
                                    className={`w-full h-12 font-semibold rounded-lg ${isInvoicePaid
                                        ? 'bg-green-600 hover:bg-green-700'
                                        : 'bg-gray-600 hover:bg-gray-700'
                                        }`}
                                >
                                    <div className="flex items-center justify-center space-x-2">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                        </svg>
                                        <span>Refresh Page</span>
                                    </div>
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Payment Methods */}
                {hasAnyPaymentMethod && canMakePayment ? (
                    <Card className="bg-white shadow-lg border border-gray-200 rounded-2xl">
                        <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200 p-4 sm:p-6">
                            <CardTitle className="text-lg sm:text-xl font-semibold text-gray-900">Choose Payment Method</CardTitle>
                        </CardHeader>
                        <CardContent className="p-4 sm:p-6">
                            <div className="space-y-3">
                                {hasWonderful && (
                                    <div className={`relative border-2 rounded-xl p-4 transition-all ${invoice.totalAmount < 5
                                        ? 'border-gray-200 bg-gray-50 opacity-60'
                                        : 'border-green-200 bg-green-50 hover:border-green-300 hover:shadow-md cursor-pointer'
                                        }`}>
                                        {/* Recommended Badge */}
                                        <div className="absolute -top-2 left-4">
                                            <div className="bg-green-600 text-white px-3 py-1 rounded-full text-xs font-bold shadow-md">
                                                ⭐ RECOMMENDED
                                            </div>
                                        </div>

                                        <div className="flex items-center space-x-3 mb-4 mt-2">
                                            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                                </svg>
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center space-x-2 mb-1">
                                                    <h4 className="font-semibold text-base text-gray-900">Bank Transfer</h4>
                                                    <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                                                        💰 Lower fees
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600">Instant secure bank payment</p>
                                                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                                                    <span className="flex items-center text-green-600">
                                                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                                                        </svg>
                                                        Save up to 2.9%
                                                    </span>
                                                    <span className="flex items-center text-green-600">
                                                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                                        </svg>
                                                        Bank-level security
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {invoice.totalAmount < 5 ? (
                                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                                                <div className="flex items-center space-x-2">
                                                    <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                    </svg>
                                                    <div>
                                                        <p className="text-amber-800 font-medium text-sm">Minimum £0.05 required</p>
                                                        <p className="text-amber-700 text-xs">Bank payments need at least £0.05 to process</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : null}

                                        <Button
                                            onClick={() => handlePreparePayment('wonderful')}
                                            disabled={isPreparingPayment || invoice.totalAmount < 5 || !canMakePayment}
                                            className="w-full h-12 bg-green-600 hover:bg-green-700 disabled:bg-gray-400 rounded-lg font-semibold"
                                        >
                                            {isPreparingPayment && paymentMethod === 'wonderful' ? (
                                                <div className="flex items-center space-x-2">
                                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                                                    <span>Setting up bank payment...</span>
                                                </div>
                                            ) : !canMakePayment ? (
                                                isInvoicePaid ? "Invoice Already Paid" : "Invoice Voided"
                                            ) : invoice.totalAmount < 5 ? (
                                                "Bank Payment Unavailable"
                                            ) : (
                                                <div className="flex items-center justify-center space-x-2">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                                                    </svg>
                                                    <span>Pay with Bank Transfer</span>
                                                </div>
                                            )}
                                        </Button>
                                    </div>
                                )}

                                {hasStripe && (
                                    <div className="border-2 border-gray-200 bg-blue-50 hover:border-blue-300 hover:shadow-md rounded-xl p-4 transition-all cursor-pointer">
                                        <div className="flex items-center space-x-3 mb-4">
                                            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-blue-600" viewBox="0 0 24 24" fill="none">
                                                    <rect x="2" y="6" width="20" height="12" rx="3" fill="currentColor" />
                                                    <path d="M6 10h4v4H6z" fill="white" />
                                                    <path d="M12 10h6v1h-6z" fill="white" />
                                                    <path d="M12 13h4v1h-4z" fill="white" />
                                                </svg>
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center space-x-2 mb-1">
                                                    <h4 className="font-semibold text-base text-gray-900">Card Payment</h4>
                                                    <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-medium">
                                                        ⚡ Instant
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600">Visa, Mastercard, American Express</p>
                                                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                                                    <span className="flex items-center text-blue-600">
                                                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                                        </svg>
                                                        Immediate processing
                                                    </span>
                                                    <span className="flex items-center text-blue-600">
                                                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        Worldwide accepted
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <Button
                                            onClick={() => handlePreparePayment('stripe')}
                                            disabled={isPreparingPayment || !canMakePayment}
                                            variant="outline"
                                            className="w-full h-12 border-2 border-blue-300 hover:bg-blue-100 hover:border-blue-400 rounded-lg font-semibold text-blue-700"
                                        >
                                            {isPreparingPayment && paymentMethod === 'stripe' ? (
                                                <div className="flex items-center space-x-2">
                                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
                                                    <span>Setting up card payment...</span>
                                                </div>
                                            ) : !canMakePayment ? (
                                                isInvoicePaid ? "Invoice Already Paid" : "Invoice Voided"
                                            ) : (
                                                <div className="flex items-center justify-center space-x-2">
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                                                    </svg>
                                                    <span>Pay with Card</span>
                                                </div>
                                            )}
                                        </Button>
                                    </div>
                                )}

                                {showManualBankTransfer && (
                                    <div className="border-2 border-gray-200 bg-amber-50 hover:border-amber-300 hover:shadow-md rounded-xl p-4 transition-all cursor-pointer">
                                        <div className="flex items-center space-x-3 mb-4">
                                            <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                                                <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M7 3h10a4 4 0 014 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a4 4 0 014-4z" />
                                                </svg>
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center space-x-2 mb-1">
                                                    <h4 className="font-semibold text-base text-gray-900">Manual Bank Transfer</h4>
                                                    <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full text-xs font-medium">
                                                        🏦 Direct
                                                    </span>
                                                </div>
                                                <p className="text-sm text-gray-600">{hasBankTransfer ? 'Transfer directly to our bank account' : 'Contact merchant for payment instructions'}</p>
                                                <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                                                    <span className="flex items-center text-amber-600">
                                                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                                        </svg>
                                                        No processing fees
                                                    </span>
                                                    <span className="flex items-center text-amber-600">
                                                        <svg className="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        Secure & reliable
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <Button
                                            onClick={() => setPaymentMethod('manual-bank-transfer')}
                                            disabled={isPreparingPayment || !canMakePayment}
                                            variant="outline"
                                            className="w-full h-12 border-2 border-amber-300 hover:bg-amber-100 hover:border-amber-400 rounded-lg font-semibold text-amber-700"
                                        >
                                            <div className="flex items-center justify-center space-x-2">
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-4m-5 0H3m2 0h3M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                                </svg>
                                                <span>{hasBankTransfer ? 'View Bank Details' : 'Contact for Payment'}</span>
                                            </div>
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <Card className="bg-yellow-50 border border-yellow-200 shadow-lg rounded-2xl">
                        <CardContent className="p-4 sm:p-6">
                            <div className="flex items-center space-x-3">
                                <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-yellow-800">No Payment Methods Available</h4>
                                    <p className="text-sm text-yellow-700 leading-relaxed">Payment processing is not currently enabled for this invoice. Please contact the merchant for assistance.</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Payment Forms */}
                {paymentMethod === 'stripe' && clientSecret && stripePromise ? (
                    <Card className="bg-white shadow-lg border border-gray-200 rounded-2xl">
                        <CardContent className="p-6">
                            <Elements stripe={stripePromise} options={{ clientSecret }}>
                                <StripeCheckoutForm
                                    amountToPay={amountToPay}
                                    paymentOption={paymentOption}
                                    currency={operatorSettings.currency || 'GBP'}
                                    onPaymentSuccess={handlePaymentSuccess}
                                />
                            </Elements>
                        </CardContent>
                    </Card>
                ) : paymentMethod === 'wonderful' && wonderfulPaymentIntentId && wonderfulPaymentUrl ? (
                    <Card className="bg-white shadow-lg border border-gray-200 rounded-2xl">
                        <CardContent className="p-6">
                            <WonderfulCheckoutForm
                                amountToPay={amountToPay}
                                paymentOption={paymentOption}
                                paymentIntentId={wonderfulPaymentIntentId}
                                paymentUrl={wonderfulPaymentUrl}
                                currency={operatorSettings.currency || 'GBP'}
                                onPaymentSuccess={handlePaymentSuccess}
                            />
                        </CardContent>
                    </Card>
                ) : paymentMethod === 'manual-bank-transfer' ? (
                    <Card className="bg-white shadow-lg border border-amber-200 rounded-2xl">
                        <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200 p-4 sm:p-6">
                            <CardTitle className="text-lg sm:text-xl font-semibold text-amber-900 flex items-center">
                                <svg className="w-6 h-6 mr-2 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M7 3h10a4 4 0 014 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a4 4 0 014-4z" />
                                </svg>
                                Bank Transfer Details
                            </CardTitle>
                            <p className="text-amber-700 text-sm mt-1">{hasBankTransfer ? 'Use these details to transfer the payment amount' : 'Contact merchant for payment instructions'}</p>
                        </CardHeader>
                        <CardContent className="p-4 sm:p-6">
                            <div className="space-y-6">
                                {/* Amount to Transfer */}
                                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-amber-800 font-medium">Amount to Transfer:</span>
                                        <span className="text-xl font-bold text-amber-900">{symbol}{(amountToPay / 100).toFixed(2)}</span>
                                    </div>
                                    <p className="text-amber-700 text-sm mt-1">Please transfer the exact amount shown above</p>
                                </div>

                                {/* Bank Details */}
                                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                                    <h4 className="font-semibold text-gray-900 mb-3">{hasBankTransfer ? 'Bank Account Details' : 'Contact Information'}</h4>
                                    <div className="space-y-3">
                                        {hasBankTransfer ? (
                                            <div className="whitespace-pre-line text-sm text-gray-700 leading-relaxed">
                                                {operatorSettings.bankDetails}
                                            </div>
                                        ) : (
                                            <div className="space-y-3">
                                                <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                                                    <div className="flex items-center space-x-2 mb-2">
                                                        <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        <h5 className="font-medium text-amber-800">Payment Setup Required</h5>
                                                    </div>
                                                    <p className="text-sm text-amber-700 leading-relaxed">
                                                        Bank transfer details are not currently configured. Please contact the merchant directly for payment instructions.
                                                    </p>
                                                </div>
                                                <div className="text-sm text-gray-600">
                                                    <p className="mb-2"><strong>What to include when contacting:</strong></p>
                                                    <ul className="list-disc list-inside space-y-1 text-gray-600">
                                                        <li>Invoice number: <span className="font-mono font-medium">{invoice.invoiceNumber}</span></li>
                                                        <li>Amount to pay: <span className="font-medium">{symbol}{(amountToPay / 100).toFixed(2)}</span></li>
                                                        <li>Your preferred payment method</li>
                                                    </ul>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Payment Reference */}
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                                    <h4 className="font-semibold text-blue-900 mb-2">Payment Reference</h4>
                                    <div className="flex items-center justify-between bg-white border border-blue-200 rounded-lg p-3">
                                        <span className="font-mono text-lg font-bold text-blue-800">{invoice.invoiceNumber}</span>
                                        <Button
                                            onClick={() => navigator.clipboard.writeText(invoice.invoiceNumber)}
                                            variant="outline"
                                            size="sm"
                                            className="text-blue-600 border-blue-300 hover:bg-blue-50"
                                        >
                                            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                            </svg>
                                            Copy
                                        </Button>
                                    </div>
                                    <p className="text-blue-700 text-sm mt-2">
                                        <strong>Important:</strong> Please include this reference in your transfer so we can match your payment to this invoice.
                                    </p>
                                </div>

                                {/* Instructions */}
                                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                                    <h4 className="font-semibold text-green-900 mb-2">Next Steps</h4>
                                    <ol className="list-decimal list-inside text-sm text-green-800 space-y-1">
                                        <li>Transfer <strong>{symbol}{(amountToPay / 100).toFixed(2)}</strong> to the bank account above</li>
                                        <li>Include the reference <strong>{invoice.invoiceNumber}</strong> in your transfer</li>
                                        <li>Allow 1-3 business days for processing</li>
                                        <li>You'll receive a confirmation email once we receive your payment</li>
                                    </ol>
                                </div>

                                {/* Contact Support */}
                                <div className="text-center pt-4 border-t border-gray-200">
                                    <p className="text-gray-600 text-sm mb-3">Need help with your bank transfer?</p>
                                    <div className="flex flex-col sm:flex-row gap-2 justify-center">
                                        {operator?.phone && (
                                            <Button variant="outline" size="sm" className="flex items-center">
                                                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                                </svg>
                                                {operator.phone}
                                            </Button>
                                        )}
                                        {operator?.email && (
                                            <Button variant="outline" size="sm" className="flex items-center">
                                                <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                                </svg>
                                                {operator.email}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ) : null}

                {/* Security Notice */}
                <div className="bg-gray-50 border border-gray-200 rounded-xl p-4">
                    <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                            <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.031 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                            </svg>
                        </div>
                        <div className="flex-1">
                            <p className="text-sm text-gray-700">
                                <span className="font-medium">Your payment is secure.</span> This page is protected by SSL encryption and industry-standard security measures.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
} 