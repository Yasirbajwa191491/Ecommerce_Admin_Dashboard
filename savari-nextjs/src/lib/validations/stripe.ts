import { z } from "zod";

export const stripeCallbackSchema = z.object({
    code: z.string().min(1, "Authorization code is required"),
    state: z.string().min(1, "State parameter is required"),
    error: z.string().nullish(),
    error_description: z.string().nullish(),
});

export const stripeAccountSchema = z.object({
    accountId: z.string().optional(),
    businessName: z.string().min(1).optional(),
    email: z.string().email().optional(),
});

export const stripeConfigSchema = z.object({
    clientId: z.string().min(1, "Stripe client ID is required"),
    secretKey: z.string().min(1, "Stripe secret key is required"),
    publishableKey: z.string().min(1, "Stripe publishable key is required"),
});

export const wonderfulConfigSchema = z.object({
    apiKey: z.string().min(1, "Wonderful API key is required"),
});

export const stripeManualConfigSchema = z.object({
    publishableKey: z.string().min(1, "Stripe publishable key is required").refine(
        (key) => key.startsWith("pk_"),
        "Publishable key must start with 'pk_'"
    ),
    secretKey: z.string().min(1, "Stripe secret key is required").refine(
        (key) => key.startsWith("sk_"),
        "Secret key must start with 'sk_'"
    ),
});

export const integrationSettingsSchema = z.object({
    stripeClientId: z.string().optional(),
    stripeSecretKey: z.string().optional(),
    stripePublishableKey: z.string().optional(),
    stripeAccountId: z.string().nullish(),
    stripeConnected: z.boolean().optional(),
    stripeActive: z.boolean().optional(),
    wonderfulApiKey: z.string().nullish(),
    wonderfulWebhookSecret: z.string().nullish(),
    wonderfulConnected: z.boolean().optional(),
    wonderfulActive: z.boolean().optional(),
    xeroConnected: z.boolean().optional(),
    xeroActive: z.boolean().optional(),
    quickbooksConnected: z.boolean().optional(),
    quickbooksActive: z.boolean().optional(),
    samaraConnected: z.boolean().optional(),
    samaraActive: z.boolean().optional(),
});

export type StripeCallback = z.infer<typeof stripeCallbackSchema>;
export type StripeAccount = z.infer<typeof stripeAccountSchema>;
export type StripeConfig = z.infer<typeof stripeConfigSchema>;
export type StripeManualConfig = z.infer<typeof stripeManualConfigSchema>;
export type WonderfulConfig = z.infer<typeof wonderfulConfigSchema>;
export type IntegrationSettingsData = z.infer<typeof integrationSettingsSchema>; 