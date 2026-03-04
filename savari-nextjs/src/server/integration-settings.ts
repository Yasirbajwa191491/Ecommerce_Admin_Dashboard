"use server";

import { createHmac, timingSafeEqual } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { integrationSettings } from "~/db/schema/integration-settings-schema";
import { decryptString, encryptString } from "~/lib/utils/idHasher";
import { getBaseUrl } from "~/lib/utils/payment-urls";
import { logSecurityEvent, withFailSafeObject } from "~/lib/utils/security-helpers";
import {
    integrationSettingsSchema,
    stripeConfigSchema,
    stripeManualConfigSchema,
    wonderfulConfigSchema,
    type IntegrationSettingsData,
    type StripeConfig
} from "~/lib/validations/stripe";
import { getUserSessionOrThrow } from "~/server/services/require-user";

const STRIPE_REDIRECT_URI = getBaseUrl() + "/api/stripe/callback";

// ✅ OAuth State Management - Stateless with cryptographic signatures

const OAUTH_STATE_SECRET = (() => {
    const secret = process.env.OAUTH_STATE_SECRET || process.env.BETTER_AUTH_SECRET;
    if (!secret) {
        throw new Error(
            "CRITICAL SECURITY ERROR: Missing required OAuth state secret. " +
            "Set OAUTH_STATE_SECRET or BETTER_AUTH_SECRET environment variable. " +
            "Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
        );
    }
    if (secret.length < 32) {
        throw new Error(
            "CRITICAL SECURITY ERROR: OAuth state secret is too short. " +
            "Use a cryptographically secure random string of at least 32 characters."
        );
    }
    return secret;
})();
const OAUTH_STATE_EXPIRY = 15 * 60 * 1000; // 15 minutes

interface OAuthStateData {
    operatorId: string;
    timestamp: number;
    nonce: string;
}

function createOAuthState(operatorId: string): string {
    const stateData: OAuthStateData = {
        operatorId,
        timestamp: Date.now(),
        nonce: crypto.randomUUID()
    };

    const payload = JSON.stringify(stateData);
    const signature = createHmac('sha256', OAUTH_STATE_SECRET)
        .update(payload)
        .digest('base64url');

    // Create state as base64url(payload).signature
    const state = `${Buffer.from(payload).toString('base64url')}.${signature}`;

    return state;
}

function verifyOAuthState(state: string, expectedOperatorId: string): boolean {
    try {
        if (!state || typeof state !== 'string') {
            return false;
        }

        const parts = state.split('.');
        if (parts.length !== 2) {
            return false;
        }

        const [payloadB64, signature] = parts;

        // Validate that both parts exist
        if (!payloadB64 || !signature) {
            return false;
        }

        const payload = Buffer.from(payloadB64, 'base64url').toString('utf8');

        // Verify signature
        const expectedSignature = createHmac('sha256', OAUTH_STATE_SECRET)
            .update(payload)
            .digest('base64url');

        const signatureBuffer = Buffer.from(signature, 'base64url');
        const expectedSignatureBuffer = Buffer.from(expectedSignature, 'base64url');

        if (!timingSafeEqual(signatureBuffer, expectedSignatureBuffer)) {
            return false;
        }

        // Parse and validate payload
        const stateData: OAuthStateData = JSON.parse(payload);

        // Check expiration
        if (Date.now() - stateData.timestamp > OAUTH_STATE_EXPIRY) {
            return false;
        }

        // Check operator ID
        if (stateData.operatorId !== expectedOperatorId) {
            return false;
        }

        return true;
    } catch (error) {
        return false;
    }
}

// ✅ Get Integration Settings
export async function getIntegrationSettings(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INTEGRATION_ACCESS', { operatorId, action: 'get_settings' });

        const [settings] = await db.select()
            .from(integrationSettings)
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        return settings || null;
    });
}

// ✅ Update Integration Settings
export async function updateIntegrationSettings(data: Partial<IntegrationSettingsData>): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INTEGRATION_ACCESS', { operatorId, action: 'update_settings' });

        const user = await getUserSessionOrThrow();
        const validatedData = integrationSettingsSchema.partial().parse(data);

        try {
            // Check if settings exist
            const [existing] = await db.select()
                .from(integrationSettings)
                .where(eq(integrationSettings.operatorId, operatorId))
                .limit(1);

            if (existing) {
                // Update existing settings
                const [updated] = await db.update(integrationSettings)
                    .set({
                        ...validatedData,
                        updatedBy: user.id,
                        updatedAt: new Date(),
                    })
                    .where(eq(integrationSettings.operatorId, operatorId))
                    .returning();

                return { success: true, settings: updated };
            } else {
                // Create new settings
                const [created] = await db.insert(integrationSettings)
                    .values({
                        id: crypto.randomUUID(),
                        operatorId,
                        ...validatedData,
                        createdBy: user.id,
                        updatedBy: user.id,
                    })
                    .returning();

                return { success: true, settings: created };
            }
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

// ✅ Stripe Integration Functions

export async function redirectToStripe(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_INTEGRATION', { operatorId, action: 'redirect_to_oauth' });

        try {
            // Get Stripe config from settings
            const settings = await getIntegrationSettings();
            if (!settings?.stripeClientId) {
                return {
                    success: false,
                    error: "Stripe client ID not configured. Please contact your administrator."
                };
            }

            const state = createOAuthState(operatorId);

            const stripeOAuthUrl = new URL("https://connect.stripe.com/oauth/authorize");
            stripeOAuthUrl.searchParams.set("response_type", "code");
            stripeOAuthUrl.searchParams.set("client_id", settings.stripeClientId);
            stripeOAuthUrl.searchParams.set("scope", "read_write");
            stripeOAuthUrl.searchParams.set("redirect_uri", STRIPE_REDIRECT_URI);
            stripeOAuthUrl.searchParams.set("state", state);

            return {
                success: true,
                url: stripeOAuthUrl.toString()
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function handleStripeCallback(callbackData: any): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_INTEGRATION', { operatorId, action: 'handle_callback' });

        try {
            const { code, state, error, error_description } = callbackData;

            if (error) {
                return {
                    success: false,
                    error: error_description || error
                };
            }

            // Validate required parameters
            if (!code || !state) {
                return {
                    success: false,
                    error: "Missing required OAuth parameters"
                };
            }

            // Verify OAuth state to prevent CSRF attacks
            if (!verifyOAuthState(state, operatorId)) {
                return {
                    success: false,
                    error: "Invalid or expired OAuth state"
                };
            }

            // Get settings to verify state and get client credentials
            const settings = await getIntegrationSettings();

            if (!settings) {
                return {
                    success: false,
                    error: "Integration settings not found"
                };
            }

            const { stripeClientId, stripeSecretKey } = settings;

            if (!stripeClientId || !stripeSecretKey) {
                return {
                    success: false,
                    error: "Stripe configuration incomplete"
                };
            }

            // Exchange code for access token
            const tokenResponse = await fetch("https://connect.stripe.com/oauth/token", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({
                    client_secret: stripeSecretKey,
                    code,
                    grant_type: "authorization_code",
                    redirect_uri: STRIPE_REDIRECT_URI, // Required by OAuth 2.0 spec - must match authorization request
                }),
            });

            const tokenData = await tokenResponse.json();

            if (tokenData.error) {
                return {
                    success: false,
                    error: tokenData.error_description || tokenData.error
                };
            }

            // Update settings with connection info
            await updateIntegrationSettings({
                stripeAccountId: tokenData.stripe_user_id,
                stripeConnected: true,
                stripeActive: false, // Default to inactive when first connected
            });

            return {
                success: true,
                accountId: tokenData.stripe_user_id
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function disconnectStripe(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_INTEGRATION', { operatorId, action: 'disconnect' });

        try {
            // Update settings to disconnect
            await updateIntegrationSettings({
                stripeAccountId: null,
                stripeConnected: false,
                stripeActive: false, // Automatically deactivate when disconnected
            });

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function getStripeConnectionStatus(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_INTEGRATION', { operatorId, action: 'get_status' });

        try {
            const settings = await getIntegrationSettings();

            return {
                connected: !!settings?.stripeConnected,
                active: !!settings?.stripeActive,
                accountId: settings?.stripeAccountId || null,
                hasConfig: !!(settings?.stripeClientId && settings?.stripeSecretKey)
            };
        } catch (error) {
            return {
                connected: false,
                active: false,
                accountId: null,
                hasConfig: false
            };
        }
    });
}

// ✅ Wonderful Integration Functions

// Test Wonderful API key by making a simple API call
async function testWonderfulApiKey(apiKey: string): Promise<void> {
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
            const errorData = await response.json().catch(() => ({ message: 'Invalid API response' }));
            throw new Error(`Invalid API key: ${errorData.message || response.statusText}`);
        }

        // If we get here, the API key is valid
    } catch (error) {
        if (error instanceof Error) {
            throw error;
        }
        throw new Error('Failed to validate API key');
    }
}

export async function connectWonderful(apiKey: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('WONDERFUL_INTEGRATION', { operatorId, action: 'connect' });

        try {
            const validatedData = wonderfulConfigSchema.parse({
                apiKey
            });

            // Test API key by making a simple request to validate it
            await testWonderfulApiKey(validatedData.apiKey);

            // Encrypt the sensitive data before storing
            const encryptedApiKey = encryptString(validatedData.apiKey);

            await updateIntegrationSettings({
                wonderfulApiKey: encryptedApiKey,
                wonderfulWebhookSecret: null, // Remove webhook secret
                wonderfulConnected: true,
                wonderfulActive: false, // Default to inactive when first connected
            });

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Invalid API key"
            };
        }
    });
}

export async function disconnectWonderful(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('WONDERFUL_INTEGRATION', { operatorId, action: 'disconnect' });

        try {
            await updateIntegrationSettings({
                wonderfulApiKey: null,
                wonderfulWebhookSecret: null, // Keep for backward compatibility
                wonderfulConnected: false,
                wonderfulActive: false, // Automatically deactivate when disconnected
            });

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function getWonderfulConnectionStatus(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('WONDERFUL_INTEGRATION', { operatorId, action: 'get_status' });

        try {
            const settings = await getIntegrationSettings();

            return {
                connected: !!settings?.wonderfulConnected,
                active: !!settings?.wonderfulActive,
                hasApiKey: !!settings?.wonderfulApiKey
            };
        } catch (error) {
            return {
                connected: false,
                active: false,
                hasApiKey: false
            };
        }
    });
}

// ✅ Update Integration Active Status
export async function updateIntegrationActiveStatus(integrationId: string, active: boolean): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('INTEGRATION_ACCESS', { operatorId, action: 'update_active_status', integrationId, active });

        try {
            const user = await getUserSessionOrThrow();

            // First check if the integration is connected before allowing active status change
            const settings = await getIntegrationSettings();

            let isConnected = false;
            switch (integrationId) {
                case 'stripe':
                case 'stripe-config':
                    isConnected = !!settings?.stripeConnected;
                    break;
                case 'wonderful':
                    isConnected = !!settings?.wonderfulConnected;
                    break;
                case 'xero':
                    isConnected = !!settings?.xeroConnected;
                    break;
                case 'quickbooks':
                    isConnected = !!settings?.quickbooksConnected;
                    break;
                case 'samara':
                    isConnected = !!settings?.samaraConnected;
                    break;
                default:
                    return {
                        success: false,
                        error: `Unknown integration: ${integrationId}`
                    };
            }

            // Prevent activating disconnected integrations
            if (active && !isConnected) {
                return {
                    success: false,
                    error: `Cannot activate ${integrationId} integration. Please connect it first.`
                };
            }

            const updateData: any = {
                updatedBy: user.id,
                updatedAt: new Date(),
            };

            // Map integration ID to the correct field
            switch (integrationId) {
                case 'stripe':
                case 'stripe-config':
                    updateData.stripeActive = active;
                    break;
                case 'wonderful':
                    updateData.wonderfulActive = active;
                    break;
                case 'xero':
                    updateData.xeroActive = active;
                    break;
                case 'quickbooks':
                    updateData.quickbooksActive = active;
                    break;
                case 'samara':
                    updateData.samaraActive = active;
                    break;
                default:
                    return {
                        success: false,
                        error: `Unknown integration: ${integrationId}`
                    };
            }

            // Check if settings exist
            const [existing] = await db.select()
                .from(integrationSettings)
                .where(eq(integrationSettings.operatorId, operatorId))
                .limit(1);

            if (existing) {
                // Update existing settings
                const [updated] = await db.update(integrationSettings)
                    .set(updateData)
                    .where(eq(integrationSettings.operatorId, operatorId))
                    .returning();

                return { success: true, settings: updated };
            } else {
                // Create new settings with the active status
                const [created] = await db.insert(integrationSettings)
                    .values({
                        id: crypto.randomUUID(),
                        operatorId,
                        ...updateData,
                        createdBy: user.id,
                    })
                    .returning();

                return { success: true, settings: created };
            }
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

// ✅ Manual Stripe Configuration Functions

export async function connectStripeManual(publishableKey: string, secretKey: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_MANUAL_CONFIG', { operatorId, action: 'connect' });

        try {
            const validatedData = stripeManualConfigSchema.parse({
                publishableKey,
                secretKey
            });

            // Encrypt the keys before storing
            const encryptedPublishableKey = encryptString(validatedData.publishableKey);
            const encryptedSecretKey = encryptString(validatedData.secretKey);

            await updateIntegrationSettings({
                stripePublishableKey: encryptedPublishableKey,
                stripeSecretKey: encryptedSecretKey,
                stripeConnected: true,
                stripeActive: false, // Default to inactive when first connected
            });

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Invalid Stripe keys"
            };
        }
    });
}

export async function disconnectStripeManual(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_MANUAL_CONFIG', { operatorId, action: 'disconnect' });

        try {
            // Update database directly to set keys to null (clear them)
            await db.update(integrationSettings)
                .set({
                    stripePublishableKey: null,
                    stripeSecretKey: null,
                    stripeConnected: false,
                    stripeActive: false, // Automatically deactivate when disconnected
                    updatedBy: (await getUserSessionOrThrow()).id,
                    updatedAt: new Date(),
                })
                .where(eq(integrationSettings.operatorId, operatorId));

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function getStripeManualConnectionStatus(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('STRIPE_MANUAL_CONFIG', { operatorId, action: 'get_status' });

        try {
            const settings = await getIntegrationSettings();

            return {
                connected: !!settings?.stripeConnected && !!settings?.stripePublishableKey && !!settings?.stripeSecretKey,
                active: !!settings?.stripeActive,
                hasKeys: !!(settings?.stripePublishableKey && settings?.stripeSecretKey)
            };
        } catch (error) {
            return {
                connected: false,
                active: false,
                hasKeys: false
            };
        }
    });
}

// Helper function to decrypt Stripe keys for payment processing
export async function getDecryptedStripeKeys(operatorId: string): Promise<{
    publishableKey: string | null;
    secretKey: string | null;
} | null> {
    try {
        logSecurityEvent('STRIPE_DECRYPT_KEYS', { operatorId, action: 'decrypt' });

        const settings = await getIntegrationSettings();

        if (!settings?.stripePublishableKey || !settings?.stripeSecretKey) {
            return null;
        }

        const publishableKey = decryptString(settings.stripePublishableKey);
        const secretKey = decryptString(settings.stripeSecretKey);

        return {
            publishableKey,
            secretKey
        };
    } catch (error) {
        return null;
    }
}

// ✅ Seeder Functions

export async function seedIntegrationSettings(
    operatorId: string,
    stripeConfig: StripeConfig
): Promise<any> {
    try {
        const user = await getUserSessionOrThrow();
        const validatedConfig = stripeConfigSchema.parse(stripeConfig);

        // Check if settings already exist
        const [existing] = await db.select()
            .from(integrationSettings)
            .where(eq(integrationSettings.operatorId, operatorId))
            .limit(1);

        if (existing) {
            // Update existing
            await db.update(integrationSettings)
                .set({
                    stripeClientId: validatedConfig.clientId,
                    stripeSecretKey: validatedConfig.secretKey,
                    stripePublishableKey: validatedConfig.publishableKey,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(eq(integrationSettings.operatorId, operatorId));
        } else {
            // Create new
            await db.insert(integrationSettings)
                .values({
                    id: crypto.randomUUID(),
                    operatorId,
                    stripeClientId: validatedConfig.clientId,
                    stripeSecretKey: validatedConfig.secretKey,
                    stripePublishableKey: validatedConfig.publishableKey,
                    createdBy: user.id,
                    updatedBy: user.id,
                });
        }

        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Unknown error"
        };
    }
} 