CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"invoice_id" integer,
	"amount" bigint DEFAULT 0 NOT NULL,
	"payment_date" timestamp with time zone,
	"payment_type" text NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "invoice_items_invoice_id_idx";--> statement-breakpoint
DROP INDEX "invoice_items_job_id_idx";--> statement-breakpoint
DROP INDEX "invoice_items_nominal_code_id_idx";--> statement-breakpoint
DROP INDEX "invoice_items_unit_cost_idx";--> statement-breakpoint
DROP INDEX "invoice_items_total_amount_idx";--> statement-breakpoint
DROP INDEX "invoice_items_invoice_job_unique_idx";--> statement-breakpoint
ALTER TABLE "operator_settings" ALTER COLUMN "deposit_percentage" SET DATA TYPE numeric(19, 2);--> statement-breakpoint
ALTER TABLE "operator_settings" ALTER COLUMN "deposit_percentage" SET DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_invoice_id_idx" ON "payments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "payments_operator_id_idx" ON "payments" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "payments_payment_type_idx" ON "payments" USING btree ("payment_type");--> statement-breakpoint
CREATE INDEX "payments_payment_date_idx" ON "payments" USING btree ("payment_date");