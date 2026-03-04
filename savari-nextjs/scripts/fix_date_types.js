#!/usr/bin/env node

const { drizzle } = require('drizzle-orm/neon-http');
const { neon } = require('@neondatabase/serverless');
require('dotenv').config();

async function fixDateTypes() {
    if (!process.env.DATABASE_URL) {
        throw new Error('DATABASE_URL environment variable is required');
    }
    const sql = neon(process.env.DATABASE_URL);
    const db = drizzle(sql);

    try {
        console.log('Starting date type conversions...');

        // Fix jobs.job_date
        console.log('Converting jobs.job_date from bigint to timestamp...');
        await sql`ALTER TABLE "jobs" ADD COLUMN "job_date_temp" timestamp with time zone`;
        await sql`UPDATE "jobs" SET "job_date_temp" = to_timestamp("job_date" / 1000.0) WHERE "job_date" IS NOT NULL`;
        await sql`ALTER TABLE "jobs" DROP COLUMN "job_date"`;
        await sql`ALTER TABLE "jobs" RENAME COLUMN "job_date_temp" TO "job_date"`;
        await sql`ALTER TABLE "jobs" ALTER COLUMN "job_date" SET NOT NULL`;

        // Fix invoices.invoice_date (if it exists and needs conversion)
        try {
            console.log('Converting invoices.invoice_date from bigint to timestamp...');
            await sql`ALTER TABLE "invoices" ADD COLUMN "invoice_date_temp" timestamp with time zone`;
            await sql`UPDATE "invoices" SET "invoice_date_temp" = to_timestamp("invoice_date" / 1000.0) WHERE "invoice_date" IS NOT NULL`;
            await sql`ALTER TABLE "invoices" DROP COLUMN "invoice_date"`;
            await sql`ALTER TABLE "invoices" RENAME COLUMN "invoice_date_temp" TO "invoice_date"`;
        } catch (e) {
            console.log('Invoice date conversion skipped or already done:', e instanceof Error ? e.message : String(e));
        }

        console.log('Date type conversions completed successfully!');
    } catch (error) {
        console.error('Error during migration:', error);
        process.exit(1);
    }
}

fixDateTypes(); 