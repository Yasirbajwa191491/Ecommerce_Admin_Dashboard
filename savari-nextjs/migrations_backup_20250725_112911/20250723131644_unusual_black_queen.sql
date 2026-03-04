ALTER TABLE "operator_settings" ALTER COLUMN "deposit_percentage" SET DATA TYPE numeric(19, 2);--> statement-breakpoint
ALTER TABLE "operator_settings" ALTER COLUMN "deposit_percentage" SET DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "stripe_intent_id" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "status" text DEFAULT 'succeeded';--> statement-breakpoint
CREATE INDEX "payments_intent_idx" ON "payments" USING btree ("stripe_intent_id");