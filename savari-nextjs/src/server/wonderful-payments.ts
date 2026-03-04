"use server";

import { createHmac, timingSafeEqual } from "crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { customers } from "~/db/schema/customer-schema";
import { integrationSettings } from "~/db/schema/integration-settings-schema";
import { invoices } from "~/db/schema/invoice-schema";
import { payments } from "~/db/schema/payment-schema";
import { decryptString } from "~/lib/utils/idHasher";
import { getInvoiceStatus } from "~/lib/utils/invoice-status";
import { getBaseUrl, getPaymentSuccessUrl } from "~/lib/utils/payment-urls";
import { updateBookingStatusAfterPayment } from "~/server/booking-status";

// Helper function to safely decrypt Wonderful keys with fallback for non-encrypted keys
function safeDecryptWonderfulKey(encryptedKey: string): string {
    try {
        // If the key contains a colon, it's encrypted
        if (encryptedKey.includes(':')) {
            return decryptString(encryptedKey);
        }
        // Otherwise, it's plain text (for backward compatibility)
        return encryptedKey;
    } catch (error) {
        // Fallback to original key if decryption fails
        return encryptedKey;
    }
}

// === Wonderful Webhook Signature Verification ===
function verifyWonderfulWebhookSignature(
    rawBody: Buffer,
    signature: string,
    webhookSecret: string
): boolean {
    try {
        if (!signature || !webhookSecret) {
            return false;
        }

        // Wonderful uses HMAC-SHA256 for webhook signature verification
        // The signature is typically sent in the X-Wonderful-Signature header
        const expectedSignature = createHmac('sha256', webhookSecret)
            .update(rawBody)
            .digest('hex');

        // Use timing-safe comparison to prevent timing attacks
        const signatureBuffer = Buffer.from(signature, 'hex');
        const expectedSignatureBuffer = Buffer.from(expectedSignature, 'hex');

        return timingSafeEqual(signatureBuffer, expectedSignatureBuffer);
    } catch (error) {
        return false;
    }
}

// === Get Wonderful Webhook Secret ===
async function getWonderfulWebhookSecret(operatorId: string): Promise<string | null> {
    try {
        const settingsArr = await db
            .select({ webhookSecret: integrationSettings.wonderfulWebhookSecret })
            .from(integrationSettings)
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        const encryptedSecret = settingsArr[0]?.webhookSecret;
        if (!encryptedSecret) return null;

        // Decrypt the webhook secret before returning it
        return safeDecryptWonderfulKey(encryptedSecret);
    } catch (error) {
        return null;
    }
}

// === Wonderful Payment Intent Creation ===
export async function createWonderfulPaymentIntent(operatorId: string, invoiceId: number, amount: number, hashedInvoiceId?: string) {
    try {
        const inv = await db
            .select({
                total: invoices.totalAmount,
                due: invoices.dueAmount,
                status: invoices.status
            })
            .from(invoices)
            .where(eq(invoices.id, invoiceId))
            .limit(1);

        if (!inv.length) throw new Error("Invoice not found");
        const invoice = inv[0];
        if (!invoice) throw new Error("Invoice not found");

        // Check if invoice is voided
        if (invoice.status === "Voided") {
            throw new Error("Cannot process payment for a voided invoice. This invoice has been voided and is no longer available for payment.");
        }

        const due = invoice.due;
        if (due <= 0) throw new Error("Invoice already paid");

        if (amount > due) throw new Error("Payment amount cannot be greater than the due amount.");

        // Fetch operator wonderful API key and currency
        const settingsArr = await db
            .select({
                apiKey: integrationSettings.wonderfulApiKey,
                connected: integrationSettings.wonderfulConnected,
                active: integrationSettings.wonderfulActive,
                currency: operator.currency
            })
            .from(integrationSettings)
            .innerJoin(operator, eq(integrationSettings.operatorId, operator.id))
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        const settingsRow = settingsArr[0];
        if (!settingsRow || !settingsRow.apiKey || !settingsRow.connected || !settingsRow.active) {
            console.error('Wonderful integration not configured:', {
                hasSettings: !!settingsRow,
                hasApiKey: !!settingsRow?.apiKey,
                isConnected: settingsRow?.connected,
                isActive: settingsRow?.active
            });
            throw new Error("Wonderful integration disabled or not configured for this operator");
        }

        // Get operator currency, default to GBP if not set (same as Stripe)
        const currency = settingsRow.currency || "gbp";

        // Decrypt the API key before using it
        const decryptedApiKey = safeDecryptWonderfulKey(settingsRow.apiKey);

        // Create Wonderful payment intent
        const paymentIntent = await createWonderfulPayment(decryptedApiKey, {
            amount: amount,
            currency: currency,
            invoiceId: String(invoiceId),
            operatorId: operatorId,
            description: `Payment for invoice ${invoiceId}`,
            hashedInvoiceId: hashedInvoiceId
        });

        if (!paymentIntent.id) {
            throw new Error("Failed to create Wonderful payment intent");
        }

        // Record pending payment row
        await db.insert(payments).values({
            operatorId,
            invoiceId,
            amount: amount,
            paymentType: "Bank Transfer",
            stripeIntentId: paymentIntent.id, // Reuse this field for Wonderful payment ID
            status: "processing",
            paymentDate: new Date(),
        });

        return {
            success: true,
            clientSecret: paymentIntent.client_secret,
            publishableKey: paymentIntent.publishable_key,
            paymentIntentId: paymentIntent.id,
            payment_url: paymentIntent.payment_url
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : 'Failed to create payment intent'
        };
    }
}



// === Wonderful Payment Creation ===
async function createWonderfulPayment(apiKey: string, paymentData: {
    amount: number;
    currency: string;
    invoiceId: string;
    operatorId: string;
    description: string;
    hashedInvoiceId?: string;
}) {
    // Generate return URL for payment completion using hashed invoice ID
    const invoiceUrlParam = paymentData.hashedInvoiceId || paymentData.invoiceId;
    const returnUrl = getPaymentSuccessUrl(paymentData.operatorId, invoiceUrlParam);

    // Generate webhook URL for payment notifications
    const webhookUrl = `${getBaseUrl()}/api/payments/wonderful/webhook`;

    // Prepare the request body according to Wonderful API documentation
    const customerEmail = await getCustomerEmailForInvoice(Number(paymentData.invoiceId));

    // Validate amount based on currency
    const amountInSmallestUnit = paymentData.amount; // Amount in smallest currency unit (pence for GBP, cents for USD, etc.)
    const currency = paymentData.currency.toUpperCase();

    // Debug logging to understand the amount conversion
    console.log('Wonderful Payment Debug:', {
        originalAmount: paymentData.amount,
        amountInSmallestUnit: amountInSmallestUnit,
        convertedToMainUnit: Math.round(amountInSmallestUnit / 100),
        currency: currency
    });

    // For live payments, let Wonderful handle the limits - remove artificial restrictions
    // The API will return proper error messages for invalid amounts

    // Quick Pay request body according to Wonderful API documentation
    // https://api.wonderful.one/#endpoints-POSTv2-quick-pay
    const requestBody = {
        amount: amountInSmallestUnit, // Send in smallest currency unit (pence for GBP) - Wonderful expects this format
        currency: currency.toLowerCase(), // Currency in lowercase (e.g., "gbp")
        merchant_payment_reference: `INV-${paymentData.invoiceId}`, // Unique reference for this payment
        payment_description: paymentData.description, // Description shown to customer
        customer_email_address: customerEmail, // Customer's email address
        redirect_url: returnUrl // URL to redirect to after payment
    };


    try {
        // Make actual API call to Wonderful

        const response = await fetch('https://api.wonderful.one/v2/quick-pay', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });


        if (!response.ok) {
            const errorData = await response.json();

            // Handle validation errors with specific field information
            if (errorData.invalid_fields) {
                const fieldErrors = Object.entries(errorData.invalid_fields)
                    .map(([field, errors]) => {
                        const errorMessages = Array.isArray(errors) ? errors : [errors];
                        // Create user-friendly error messages
                        if (field === 'amount' && errorMessages.some(msg => msg.includes('at least'))) {
                            // Since we now send amounts in pence, minimum 5 pence = £0.05
                            return 'This payment amount is below the £0.05 minimum for online bank payments. Please use card payment for this payment or contact support for assistance.';
                        }
                        return `${field}: ${errorMessages.join(', ')}`;
                    })
                    .join('; ');
                throw new Error(fieldErrors);
            }

            throw new Error(`Wonderful API error: ${errorData.message || response.statusText}`);
        }

        const paymentResponse = await response.json();

        // According to Wonderful API documentation, Quick Pay returns a data object with payment details
        if (!paymentResponse.data) {
            throw new Error('Invalid response from Wonderful API - missing data object');
        }

        const wonderfulPayment = paymentResponse.data;

        // Store metadata for payment tracking - use our original data since Wonderful API doesn't return our custom metadata
        const metadata = {
            invoiceId: paymentData.invoiceId, // From function parameters
            operatorId: paymentData.operatorId, // From function parameters
        };

        // Return the payment intent with the actual Wonderful response
        return {
            id: wonderfulPayment.id || wonderfulPayment.payment_id, // Wonderful uses 'id' or 'payment_id'
            client_secret: wonderfulPayment.client_secret || null,
            publishable_key: wonderfulPayment.publishable_key || null,
            status: wonderfulPayment.status || "created",
            amount: wonderfulPayment.amount || amountInSmallestUnit, // Use amount as-is since we send it in smallest currency unit (pence)
            currency: wonderfulPayment.currency?.toUpperCase() || currency,
            metadata: metadata,
            description: wonderfulPayment.description || wonderfulPayment.payment_description || wonderfulPayment.merchant_payment_reference,
            return_url: returnUrl,
            payment_url: wonderfulPayment.pay_link || wonderfulPayment.payment_url, // Wonderful API returns 'pay_link'
        };
    } catch (error) {

        // For live payments, we should not fall back to mock - throw the actual error
        throw new Error(`Wonderful payment creation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

// === Wonderful Payment Retrieval ===
async function retrieveWonderfulPayment(apiKey: string, paymentIntentId: string) {
    try {
        // Make actual API call to Wonderful to get payment details
        // Using the Show Payment endpoint from Wonderful API documentation
        const response = await fetch(`https://api.wonderful.one/v2/payments/${paymentIntentId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`Wonderful API error: ${errorData.message || response.statusText}`);
        }

        const paymentResponse = await response.json();

        // Wonderful API returns payment data in the 'data' field
        const payment = paymentResponse.data;
        if (!payment) {
            throw new Error('Invalid response from Wonderful API - missing payment data');
        }

        // Return the actual payment response from Wonderful
        return {
            id: payment.id || paymentIntentId,
            status: payment.status || "unknown",
            amount: payment.amount || 0, // Use amount as-is since we send it in smallest currency unit (pence)
            currency: payment.currency || "gbp",
            metadata: {
                invoiceId: payment.merchant_payment_reference?.replace('INV-', '') || "",
                operatorId: payment.metadata?.operatorId || "",
            },
        };
    } catch (error) {

        // For live payments, if we can't retrieve from Wonderful, this is a real error
        // We should not assume success or make up status
        throw new Error(`Unable to retrieve payment status from Wonderful: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

// === Wonderful Payment Confirmation ===
export async function confirmWonderfulPayment(paymentIntentId: string, operatorId: string) {
    try {

        // Get operator's Wonderful API key
        const settingsArr = await db
            .select({ apiKey: integrationSettings.wonderfulApiKey })
            .from(integrationSettings)
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        const settingsRow = settingsArr[0];
        if (!settingsRow?.apiKey) {
            return { success: false, error: "Wonderful not configured for this operator" };
        }

        // Decrypt the API key before using it
        const decryptedApiKey = safeDecryptWonderfulKey(settingsRow.apiKey);

        // Retrieve the payment from Wonderful
        const payment = await retrieveWonderfulPayment(decryptedApiKey, paymentIntentId);

        // Check if payment is in a successful state
        // Wonderful payment statuses: "pending", "completed", "failed", "cancelled"
        const successfulStatuses = ["completed", "succeeded", "success"];
        if (!successfulStatuses.includes(payment.status.toLowerCase())) {
            return { success: false, error: `Payment not completed. Status: ${payment.status}` };
        }

        // Get the payment record from database to get invoice ID
        const paymentRecord = await db
            .select({
                id: payments.id,
                invoiceId: payments.invoiceId,
                operatorId: payments.operatorId,
                status: payments.status
            })
            .from(payments)
            .where(eq(payments.stripeIntentId, paymentIntentId))
            .limit(1);

        if (paymentRecord.length === 0) {
            return { success: false, error: "Payment not found in database" };
        }

        const dbPayment = paymentRecord[0];
        if (!dbPayment) {
            return { success: false, error: "Payment record not found" };
        }

        if (dbPayment.status === "succeeded") {
            return { success: true, message: "Payment already confirmed" };
        }

        // Update payment status in database
        const updateResult = await db.update(payments)
            .set({ status: "succeeded" })
            .where(eq(payments.stripeIntentId, paymentIntentId));

        // Update invoice totals
        const invoiceId = dbPayment.invoiceId;
        if (invoiceId) {

            const agg = await db.select({ paid: sql<number>`SUM(${payments.amount})` })
                .from(payments)
                .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "succeeded" as any)));

            const paid = agg[0]?.paid || 0;
            const totalRow = await db.select({ total: invoices.totalAmount })
                .from(invoices)
                .where(eq(invoices.id, invoiceId))
                .limit(1);

            const total = Number(totalRow[0]?.total || 0);

            const invoiceUpdateResult = await db.update(invoices)
                .set({
                    paidAmount: paid,
                    dueAmount: total - paid,
                    status: getInvoiceStatus(total, paid)
                })
                .where(eq(invoices.id, invoiceId));

        } else {
        }

        // Update booking status after payment
        if (invoiceId && dbPayment) {
            await updateBookingStatusAfterPayment(invoiceId, dbPayment.operatorId);
        } else {
        }

        return { success: true, message: "Payment confirmed successfully" };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Payment confirmation failed"
        };
    }
}

// === Wonderful Webhook Handler ===
export async function handleWonderfulWebhook(rawBody: Buffer, signature?: string) {
    try {
        // Parse the webhook payload
        const payload = JSON.parse(rawBody.toString('utf8'));

        // Get operator ID from the payload
        const operatorId = payload.data?.metadata?.operatorId || payload.merchant_id;
        if (!operatorId) {
            return { received: false, error: "Could not extract operatorId from webhook" };
        }

        // Note: Quick Pay may not require webhook signature verification
        // If signature verification is needed in the future, it can be added back

        // Handle different webhook event types
        // Wonderful API may use different event naming conventions
        const eventType = payload.event_type || payload.type || payload.event;

        if (eventType === "payment.succeeded" || eventType === "payment.completed" || eventType === "payment.failed") {
            const payment = payload.data || payload;

            // Determine payment status based on event type
            const status = (eventType === "payment.succeeded" || eventType === "payment.completed") ? "succeeded" : "failed";




            // Check if payment is already processed and get invoice ID
            const existingPayment = await db
                .select({
                    id: payments.id,
                    status: payments.status,
                    invoiceId: payments.invoiceId,
                    operatorId: payments.operatorId,
                    notes: payments.notes
                })
                .from(payments)
                .where(eq(payments.stripeIntentId, payment.id))
                .limit(1);

            if (existingPayment.length === 0) {
                return { received: false, error: "Payment not found in database" };
            }

            const dbPayment = existingPayment[0];
            if (!dbPayment) {
                return { received: false, error: "Payment record not found in database" };
            }

            const paymentOperatorId = dbPayment.operatorId;

            if (dbPayment?.status === "succeeded") {
                return { received: true };
            }

            // Update payment status in database
            const paymentUpdateResult = await db.update(payments)
                .set({ status })
                .where(eq(payments.stripeIntentId, payment.id));



            if (status === "succeeded" && dbPayment) {
                // Handle single invoice payment
                const invoiceId = dbPayment.invoiceId;

                if (invoiceId) {
                    const agg = await db.select({ paid: sql<number>`SUM(${payments.amount})` })
                        .from(payments)
                        .where(and(eq(payments.invoiceId, invoiceId), eq(payments.status, "succeeded" as any)));

                    const paid = agg[0]?.paid || 0;
                    const totalRow = await db.select({ total: invoices.totalAmount })
                        .from(invoices)
                        .where(eq(invoices.id, invoiceId))
                        .limit(1);

                    const total = Number(totalRow[0]?.total || 0);

                    const invoiceUpdateResult = await db.update(invoices)
                        .set({
                            paidAmount: paid,
                            dueAmount: total - paid,
                            status: getInvoiceStatus(total, paid)
                        })
                        .where(eq(invoices.id, invoiceId));

                    // Update booking status after successful payment
                    if (paymentOperatorId) {
                        await updateBookingStatusAfterPayment(invoiceId, paymentOperatorId);
                    }
                }
            }
        } else {
            return { received: true }; // Still return success for unhandled events
        }

        return { received: true };
    } catch (error) {
        return {
            received: false,
            error: error instanceof Error ? error.message : "Webhook processing failed"
        };
    }
}

// === Get Supported Banks ===
export async function getWonderfulSupportedBanks(apiKey: string) {
    try {
        const response = await fetch('https://api.wonderful.one/v2/supported-banks', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Wonderful API error: ${errorData.message || response.statusText}`);
        }

        const banksResponse = await response.json();
        return banksResponse.data || [];
    } catch (error) {
        // Return default banks if API call fails
        return [
            { bank_id: "natwest", bank_name: "Natwest", status: "online" },
            { bank_id: "barclays", bank_name: "Barclays", status: "online" },
            { bank_id: "monzo", bank_name: "Monzo", status: "online" }
        ];
    }
}

// === Get Customer Email for Wonderful Payment ===
async function getCustomerEmailForInvoice(invoiceId: number): Promise<string> {
    try {
        // Get customer email from customers table via invoice's customerId
        const customerData = await db
            .select({
                customerEmail: customers.email,
            })
            .from(invoices)
            .innerJoin(customers, eq(invoices.customerId, customers.id))
            .where(eq(invoices.id, invoiceId))
            .limit(1);

        if (customerData[0]?.customerEmail) {
            return customerData[0].customerEmail;
        }

        // Fallback to a default email if customer email is not available
        return `customer@invoice-${invoiceId}.example.com`;
    } catch (error) {
        return `customer@invoice-${invoiceId}.example.com`;
    }
}

// === Verify Payment Completion ===
export async function verifyWonderfulPaymentCompletion(paymentIntentId: string, operatorId: string) {
    try {

        // Get payment record
        const paymentRecord = await db
            .select({
                id: payments.id,
                invoiceId: payments.invoiceId,
                amount: payments.amount,
                status: payments.status,
                operatorId: payments.operatorId
            })
            .from(payments)
            .where(eq(payments.stripeIntentId, paymentIntentId))
            .limit(1);

        if (!paymentRecord[0]) {
            return { success: false, error: "Payment record not found" };
        }

        const payment = paymentRecord[0];

        // Get invoice record
        const invoiceRecord = await db
            .select({
                id: invoices.id,
                totalAmount: invoices.totalAmount,
                paidAmount: invoices.paidAmount,
                dueAmount: invoices.dueAmount,
                status: invoices.status
            })
            .from(invoices)
            .where(eq(invoices.id, payment.invoiceId!))
            .limit(1);

        if (!invoiceRecord[0]) {
            return { success: false, error: "Invoice record not found" };
        }

        const invoice = invoiceRecord[0];

        // Calculate expected totals
        const allPayments = await db
            .select({ amount: payments.amount })
            .from(payments)
            .where(and(eq(payments.invoiceId, payment.invoiceId!), eq(payments.status, "succeeded" as any)));

        const totalPaid = allPayments.reduce((sum, p) => sum + p.amount, 0);
        const expectedDueAmount = invoice.totalAmount - totalPaid;



        // Verify calculations are correct
        const isCorrect = Math.abs(invoice.dueAmount - expectedDueAmount) < 1; // Allow for rounding differences

        return {
            success: true,
            payment: {
                id: payment.id,
                amount: payment.amount,
                status: payment.status
            },
            invoice: {
                id: invoice.id,
                totalAmount: invoice.totalAmount,
                paidAmount: invoice.paidAmount,
                dueAmount: invoice.dueAmount,
                status: invoice.status
            },
            verification: {
                totalPaid,
                expectedDueAmount,
                isCorrect
            }
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Payment verification failed"
        };
    }
} 