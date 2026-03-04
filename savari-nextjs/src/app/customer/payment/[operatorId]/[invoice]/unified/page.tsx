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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { decodeId } from "~/lib/utils/idHasher";
import { getPaymentReturnUrl } from "~/lib/utils/payment-urls";
import { getInvoicePaymentDetailsForCustomer } from "~/server/payments";

type PaymentDetails = {
    invoice: {
        id: number;
        invoiceNumber: string;
        totalAmount: number;
        paidAmount: number;
        dueAmount: number;
        status: "Unpaid" | "Paid" | "Part Paid" | "Overpaid" | "Voided";
        requiredDeposit: boolean;
        createdAt: Date;
        dueDate: Date | null;
    };
    operatorSettings: {
        stripePublishableKey: string | null;
        wonderfulApiKey: string | null;
        depositRequired: boolean | null;
        depositType: string | null;
        depositFixedAmount: number | null;
        depositPercentage: number | null;
        currency: string | null;
    };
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
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold mb-2">Payment Summary</h3>
                <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span>Payment Option:</span>
                        <span className="font-medium">{paymentOption === 'full' ? 'Full Payment' : 'Deposit Payment'}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Amount to Pay:</span>
                        <span className="font-medium">{symbol}{(amountToPay / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Payment Method:</span>
                        <span className="font-medium">Stripe</span>
                    </div>
                </div>
            </div>

            <PaymentElement />

            <Button type="submit" disabled={loading || !stripe} className="w-full">
                {loading ? "Processing Payment..." : `Pay ${symbol}${(amountToPay / 100).toFixed(2)} with Stripe`}
            </Button>
        </form>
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

        // Redirect to Wonderful payment page using the server-generated URL
        window.location.href = paymentUrl;
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold mb-2">Payment Summary</h3>
                <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                        <span>Payment Option:</span>
                        <span className="font-medium">{paymentOption === 'full' ? 'Full Payment' : 'Deposit Payment'}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Amount to Pay:</span>
                        <span className="font-medium">{symbol}{(amountToPay / 100).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                        <span>Payment Method:</span>
                        <span className="font-medium">Wonderful</span>
                    </div>
                </div>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold mb-2">Payment Information</h3>
                <p className="text-sm text-gray-600">
                    You will be redirected to Wonderful's secure payment page to complete your transaction.
                </p>
            </div>

            <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Redirecting to Wonderful..." : `Pay ${symbol}${(amountToPay / 100).toFixed(2)} with Wonderful`}
            </Button>
        </form>
    );
}

export default function UnifiedCustomerPaymentPage({ params }: { params: Promise<{ operatorId: string; invoice: string }> }) {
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
            getInvoicePaymentDetailsForCustomer(operatorId, invoiceId)
                .then(data => {
                    setDetails(data as PaymentDetails);
                    const publishableKey = data.operatorSettings.stripePublishableKey;
                    if (publishableKey && typeof publishableKey === 'string') {
                        setStripePromise(loadStripe(publishableKey));
                    }
                })
                .catch((err: Error) => toast.error(err.message))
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

    const handlePreparePayment = () => {
        if (!details || !resolvedParams) return;

        // Additional validation before attempting payment
        if (paymentMethod === 'stripe' && !hasStripe) {
            toast.error('Card payment is not available. Please contact support for assistance.');
            return;
        }

        if (paymentMethod === 'wonderful' && !hasWonderful) {
            toast.error('Bank payment is not available. Please contact support for assistance.');
            return;
        }

        startTransition(async () => {
            try {
                const { operatorId, invoice: hashedInvoiceId } = resolvedParams;
                if (operatorId && typeof operatorId === 'string') {
                    if (paymentMethod === 'stripe') {
                        const { clientSecret: newClientSecret } = await createInvoiceIntentAction(operatorId, hashedInvoiceId, amountToPay);
                        setClientSecret(newClientSecret);
                    } else if (paymentMethod === 'wonderful') {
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
                    if (paymentMethod === 'stripe') {
                        errorMessage = 'Card payment is temporarily unavailable. Please try bank payment or contact support.';
                    } else if (paymentMethod === 'wonderful') {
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

    if (isLoading || !resolvedParams) return <p className="text-center mt-20">Loading...</p>;
    if (!details) return <p className="text-center mt-20">Invoice not found.</p>;

    const { invoice, operatorSettings } = details;
    const showDepositOption = invoice.requiredDeposit && invoice.paidAmount === 0 && operatorSettings.depositRequired;

    // Basic payment method availability checks (unified page has limited operatorSettings data)
    const hasStripe = operatorSettings.stripePublishableKey &&
        operatorSettings.stripePublishableKey.trim() !== '' &&
        operatorSettings.stripePublishableKey !== '0';

    const hasWonderful = operatorSettings.wonderfulApiKey &&
        operatorSettings.wonderfulApiKey.trim() !== '' &&
        operatorSettings.wonderfulApiKey !== '0';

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

    // Handle null/undefined currency more robustly
    const operatorCurrency = operatorSettings.currency || 'GBP';
    const symbol = currencySymbols[operatorCurrency] || currencySymbols['GBP'] || '£';

    // Show success state if payment was successful
    if (paymentSuccess) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-muted/20 p-4">
                <Card className="w-full max-w-2xl">
                    <CardHeader>
                        <CardTitle className="text-center text-green-600">Payment Successful!</CardTitle>
                    </CardHeader>
                    <CardContent className="text-center space-y-4">
                        <div className="text-6xl mb-4">✅</div>
                        <p className="text-lg">Your payment has been processed successfully.</p>
                        <p className="text-sm text-muted-foreground">
                            You will receive a confirmation email shortly.
                        </p>
                        <Button
                            onClick={() => window.close()}
                            className="mt-4"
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
        <div className="flex items-center justify-center min-h-screen bg-muted/20 p-4">
            <Card className="w-full max-w-2xl">
                <CardHeader>
                    <CardTitle className="text-center">Invoice Payment</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                    {/* Invoice Details */}
                    <div className="bg-blue-50 p-4 rounded-lg">
                        <h3 className="font-semibold mb-3">Invoice Details</h3>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <span className="font-medium">Invoice #:</span> {invoice.invoiceNumber}
                            </div>
                            <div>
                                <span className="font-medium">Total Amount:</span> {symbol}{(invoice.totalAmount / 100).toFixed(2)}
                            </div>
                            <div>
                                <span className="font-medium">Amount Due:</span> {symbol}{(invoice.dueAmount / 100).toFixed(2)}
                            </div>
                            <div>
                                <span className="font-medium">Status:</span> {invoice.status}
                            </div>
                        </div>
                    </div>

                    {/* Payment Method Selection */}
                    <div className="space-y-3">
                        <Label className="text-base font-medium">Payment Method</Label>
                        <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select payment method" />
                            </SelectTrigger>
                            <SelectContent>
                                {hasStripe && <SelectItem value="stripe">Stripe</SelectItem>}
                                {hasWonderful && <SelectItem value="wonderful">Wonderful</SelectItem>}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Payment Options */}
                    {showDepositOption && (
                        <div className="space-y-3">
                            <Label className="text-base font-medium">Payment Option</Label>
                            <RadioGroup value={paymentOption} onValueChange={setPaymentOption}>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="full" id="full" />
                                    <Label htmlFor="full">Pay Full Amount ({symbol}{(invoice.dueAmount / 100).toFixed(2)})</Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <RadioGroupItem value="deposit" id="deposit" />
                                    <Label htmlFor="deposit">
                                        Pay Deposit (
                                        {operatorSettings.depositType === 'Fixed' && operatorSettings.depositFixedAmount
                                            ? `${symbol}${(parseFloat(operatorSettings.depositFixedAmount.toString())).toFixed(2)}`
                                            : `${operatorSettings.depositPercentage || 0}%`}
                                        )
                                    </Label>
                                </div>
                            </RadioGroup>
                        </div>
                    )}

                    {/* Payment Form */}
                    {paymentMethod === 'stripe' && clientSecret && stripePromise ? (
                        <Elements stripe={stripePromise} options={{ clientSecret }}>
                            <StripeCheckoutForm
                                amountToPay={amountToPay}
                                paymentOption={paymentOption}
                                currency={operatorSettings.currency || 'GBP'}
                                onPaymentSuccess={handlePaymentSuccess}
                            />
                        </Elements>
                    ) : paymentMethod === 'wonderful' && wonderfulPaymentIntentId && wonderfulPaymentUrl ? (
                        <WonderfulCheckoutForm
                            amountToPay={amountToPay}
                            paymentOption={paymentOption}
                            paymentIntentId={wonderfulPaymentIntentId}
                            paymentUrl={wonderfulPaymentUrl}
                            currency={operatorSettings.currency || 'GBP'}
                            onPaymentSuccess={handlePaymentSuccess}
                        />
                    ) : (
                        <div className="space-y-4">
                            <div className="bg-gray-50 p-4 rounded-lg">
                                <h3 className="font-semibold mb-2">Payment Summary</h3>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span>Payment Method:</span>
                                        <span className="font-medium">{paymentMethod === 'stripe' ? 'Stripe' : 'Wonderful'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Payment Option:</span>
                                        <span className="font-medium">{paymentOption === 'full' ? 'Full Payment' : 'Deposit Payment'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Amount to Pay:</span>
                                        <span className="font-medium">{symbol}{(amountToPay / 100).toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>

                            <Button onClick={handlePreparePayment} disabled={isPreparingPayment} className="w-full">
                                {isPreparingPayment ? "Preparing Payment..." : `Proceed to ${paymentMethod === 'stripe' ? 'Stripe' : 'Wonderful'} Payment`}
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
} 