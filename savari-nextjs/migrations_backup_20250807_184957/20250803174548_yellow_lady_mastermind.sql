ALTER TABLE "invoices" ADD COLUMN "original_invoice_id" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "replaces_invoice_id" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "invoice_reason" text DEFAULT 'Original' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "synced_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "invoices_original_invoice_id_idx" ON "invoices" USING btree ("original_invoice_id");--> statement-breakpoint
CREATE INDEX "invoices_replaces_invoice_id_idx" ON "invoices" USING btree ("replaces_invoice_id");--> statement-breakpoint
CREATE INDEX "invoices_invoice_reason_idx" ON "invoices" USING btree ("invoice_reason");--> statement-breakpoint
CREATE INDEX "invoices_is_active_idx" ON "invoices" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "invoices_synced_at_idx" ON "invoices" USING btree ("synced_at");