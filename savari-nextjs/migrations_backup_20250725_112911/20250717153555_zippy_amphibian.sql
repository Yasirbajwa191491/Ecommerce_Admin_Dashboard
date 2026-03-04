ALTER TABLE "addresses" ALTER COLUMN "passengers" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "movements" ALTER COLUMN "vat" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "movements" ALTER COLUMN "vat" SET DEFAULT 'no';