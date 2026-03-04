DROP INDEX "invoices_original_invoice_id_idx";--> statement-breakpoint
DROP INDEX "invoices_replaces_invoice_id_idx";--> statement-breakpoint
DROP INDEX "invoices_invoice_reason_idx";--> statement-breakpoint
DROP INDEX "invoices_is_active_idx";--> statement-breakpoint
DROP INDEX "invoices_synced_at_idx";--> statement-breakpoint
ALTER TABLE "invoices" DROP COLUMN "original_invoice_id";--> statement-breakpoint
ALTER TABLE "invoices" DROP COLUMN "replaces_invoice_id";--> statement-breakpoint
ALTER TABLE "invoices" DROP COLUMN "invoice_reason";--> statement-breakpoint
ALTER TABLE "invoices" DROP COLUMN "is_active";--> statement-breakpoint
ALTER TABLE "invoices" DROP COLUMN "synced_at";