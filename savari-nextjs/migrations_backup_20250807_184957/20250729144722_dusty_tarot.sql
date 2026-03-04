ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "quote_decline_reason" text;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "booking_decline_reason" text;