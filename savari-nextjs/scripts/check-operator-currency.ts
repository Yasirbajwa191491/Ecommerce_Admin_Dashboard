#!/usr/bin/env bun

/**
 * Check Operator Currency Script
 * 
 * This script checks what currency all operators are set to
 */

import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";

async function checkOperatorCurrency() {
    try {
        console.log("🔍 Checking all operator currencies...");

        // Get all operators and their currencies
        const allOperators = await db
            .select({
                id: operator.id,
                name: operator.name,
                currency: operator.currency,
                countryCode: operator.countryCode
            })
            .from(operator);

        if (allOperators.length === 0) {
            console.log("❌ No operators found");
            return;
        }

        console.log(`\n📋 Found ${allOperators.length} operator(s):`);
        allOperators.forEach(op => {
            console.log(`  - ${op.name} (${op.id})`);
            console.log(`    Currency: ${op.currency || 'NULL'}`);
            console.log(`    Country: ${op.countryCode || 'NULL'}`);
            console.log("");
        });

    } catch (error) {
        console.error("❌ Error checking operator currency:", error);
        process.exit(1);
    }
}

// Run the script
checkOperatorCurrency()
    .then(() => {
        console.log("✅ Currency check completed!");
        process.exit(0);
    })
    .catch((error) => {
        console.error("❌ Script failed:", error);
        process.exit(1);
    }); 