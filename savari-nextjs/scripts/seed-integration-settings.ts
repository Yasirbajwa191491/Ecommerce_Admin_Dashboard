#!/usr/bin/env bun

/**
 * Integration Settings Seeder
 * 
 * This script seeds integration settings for all existing operators with Stripe configuration.
 * 
 * Quick Setup for Basic Stripe Payments:
 * =====================================
 * 1. Get your Stripe keys from https://dashboard.stripe.com/apikeys
 * 2. Run: STRIPE_SECRET_KEY=sk_test_xxx STRIPE_PUBLISHABLE_KEY=pk_test_xxx bun run scripts/seed-integration-settings.ts
 * 3. Payments will work immediately without OAuth setup!
 * 
 * Usage Examples:
 * ==============
 * Basic payments only:
 * STRIPE_SECRET_KEY=sk_test_xxx STRIPE_PUBLISHABLE_KEY=pk_test_xxx bun run scripts/seed-integration-settings.ts
 * 
 * Full OAuth integration:
 * STRIPE_CLIENT_ID=ca_xxx STRIPE_SECRET_KEY=sk_xxx STRIPE_PUBLISHABLE_KEY=pk_xxx bun run scripts/seed-integration-settings.ts
 * 
 * Default (uses placeholder values):
 * bun run scripts/seed-integration-settings.ts
 */

import { eq } from "drizzle-orm";
import { db } from "../src/db/drizzle";
import { operator } from "../src/db/schema/auth-schema";
import { integrationSettings } from "../src/db/schema/integration-settings-schema";
import { encryptString } from "../src/lib/utils/idHasher";

// Default Stripe configuration (you can override with environment variables)
const DEFAULT_STRIPE_CONFIG = {
    clientId: process.env.STRIPE_CLIENT_ID || "ca_your_stripe_client_id_here",
    secretKey: process.env.STRIPE_SECRET_KEY || "sk_test_your_stripe_secret_key_here",
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || "pk_test_your_stripe_publishable_key_here",
};

async function seedIntegrationSettings() {
    try {
        console.log("🌱 Starting integration settings seeder...");

        // Get all operators
        const operators = await db.select({
            id: operator.id,
            name: operator.name,
            createdBy: operator.createdBy
        }).from(operator);

        console.log(`📊 Found ${operators.length} operators`);

        if (operators.length === 0) {
            console.log("⚠️  No operators found. Please create operators first.");
            return;
        }

        // Seed integration settings for each operator
        for (const op of operators) {
            console.log(`🔧 Processing operator: ${op.name} (${op.id})`);

            // Check if integration settings already exist
            const [existing] = await db
                .select()
                .from(integrationSettings)
                .where(eq(integrationSettings.operatorId, op.id))
                .limit(1);

            if (existing) {
                console.log(`  ✅ Integration settings already exist for ${op.name}`);
                continue;
            }

            // Create integration settings
            const [created] = await db
                .insert(integrationSettings)
                .values({
                    id: crypto.randomUUID(),
                    operatorId: op.id,
                    stripeClientId: DEFAULT_STRIPE_CONFIG.clientId,
                    // Encrypt Stripe keys before storing for security
                    stripeSecretKey: encryptString(DEFAULT_STRIPE_CONFIG.secretKey),
                    stripePublishableKey: encryptString(DEFAULT_STRIPE_CONFIG.publishableKey),
                    // Enable Stripe connection if valid keys are provided (not placeholder values)
                    stripeConnected: !DEFAULT_STRIPE_CONFIG.secretKey.includes("your_") && !DEFAULT_STRIPE_CONFIG.publishableKey.includes("your_"),
                    stripeActive: false, // Keep as false for OAuth-based features
                    wonderfulConnected: false,
                    xeroConnected: false,
                    quickbooksConnected: false,
                    samaraConnected: false,
                    createdBy: op.createdBy || op.id, // Use operator as creator if no createdBy
                    updatedBy: op.createdBy || op.id,
                })
                .returning();

            console.log(`  ✅ Created integration settings for ${op.name}`);
        }

        console.log("🎉 Integration settings seeding completed successfully!");

        // Display configuration info
        console.log("\n📋 Configuration Summary:");
        console.log(`   Stripe Client ID: ${DEFAULT_STRIPE_CONFIG.clientId}`);
        console.log(`   Stripe Secret Key: ${DEFAULT_STRIPE_CONFIG.secretKey.substring(0, 15)}...`);
        console.log(`   Stripe Publishable Key: ${DEFAULT_STRIPE_CONFIG.publishableKey.substring(0, 15)}...`);

        console.log("\n💳 Payment Configuration:");
        console.log("   • For basic payments: Only Secret Key and Publishable Key are required");
        console.log("   • For OAuth integration: Client ID is also needed");
        console.log("   • Connection status is only required for OAuth-based features");
        console.log("   • Payments will work immediately if valid keys are provided");

        if (DEFAULT_STRIPE_CONFIG.secretKey.includes("your_") || DEFAULT_STRIPE_CONFIG.publishableKey.includes("your_")) {
            console.log("\n⚠️  WARNING: Using default placeholder values!");
            console.log("   For basic payments, update with real Stripe keys:");
            console.log("   STRIPE_SECRET_KEY=sk_test_xxx STRIPE_PUBLISHABLE_KEY=pk_test_xxx bun run scripts/seed-integration-settings.ts");
            console.log("\n   For full OAuth integration, also include:");
            console.log("   STRIPE_CLIENT_ID=ca_xxx STRIPE_SECRET_KEY=sk_xxx STRIPE_PUBLISHABLE_KEY=pk_xxx bun run scripts/seed-integration-settings.ts");
        } else {
            console.log("\n✅ Valid Stripe keys detected! Basic payments should work immediately.");
            console.log("   Test by creating an invoice and accessing the customer payment page.");
        }

    } catch (error) {
        console.error("❌ Error seeding integration settings:", error);
        process.exit(1);
    }
}

// Run seeder
seedIntegrationSettings(); 