#!/usr/bin/env bun

/**
 * Fix Operator Currency Script
 * 
 * This script updates the operator currency from AED to GBP to fix
 * the Stripe payment currency mismatch issue.
 */

import { eq } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";

async function fixOperatorCurrency() {
    try {
        console.log("🔧 Fixing operator currency from AED to GBP...");

        // Get all operators with AED currency
        const aedOperators = await db
            .select({
                id: operator.id,
                name: operator.name,
                currency: operator.currency
            })
            .from(operator)
            .where(eq(operator.currency, "AED"));

        if (aedOperators.length === 0) {
            console.log("✅ No operators found with AED currency");
            return;
        }

        console.log(`Found ${aedOperators.length} operator(s) with AED currency:`);
        aedOperators.forEach(op => {
            console.log(`  - ${op.name} (${op.id}): ${op.currency}`);
        });

        // Update all AED operators to GBP
        const result = await db
            .update(operator)
            .set({ currency: "GBP" })
            .where(eq(operator.currency, "AED"));

        console.log("✅ Successfully updated operator currency to GBP");
        console.log("🔄 Please restart your dev server to see the changes");

        // Verify the update
        const updatedOperators = await db
            .select({
                id: operator.id,
                name: operator.name,
                currency: operator.currency
            })
            .from(operator)
            .where(eq(operator.currency, "GBP"));

        console.log("\n📋 Updated operators:");
        updatedOperators.forEach(op => {
            console.log(`  - ${op.name} (${op.id}): ${op.currency}`);
        });

    } catch (error) {
        console.error("❌ Error fixing operator currency:", error);
        process.exit(1);
    }
}

// Run the script
fixOperatorCurrency()
    .then(() => {
        console.log("\n🎉 Currency fix completed successfully!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Script failed:", error);
        process.exit(1);
    }); 