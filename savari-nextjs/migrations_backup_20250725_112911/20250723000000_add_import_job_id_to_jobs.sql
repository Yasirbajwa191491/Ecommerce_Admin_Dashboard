DO $$ BEGIN
    CREATE TYPE "public"."import_data_type" AS ENUM('customer', 'job');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
DO $$ BEGIN
    CREATE TYPE "public"."customer_import_status" AS ENUM('queued', 'processing', 'completed', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
CREATE TABLE IF NOT EXISTS "customer_import_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"user_id" text NOT NULL,
	"original_file_name" text NOT NULL,
	"file_path" text NOT NULL,
	"status" "customer_import_status" DEFAULT 'queued' NOT NULL,
	"data_type" "import_data_type" DEFAULT 'customer' NOT NULL,
	"total_rows" integer,
	"processed_rows" integer,
	"success_count" integer,
	"failure_count" integer,
	"error_log" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
ALTER TABLE "jobs" ADD COLUMN IF NOT EXISTS "import_job_id" text;
CREATE INDEX IF NOT EXISTS "customer_import_operator_idx" ON "customer_import_jobs" USING btree ("operator_id");
CREATE INDEX IF NOT EXISTS "customer_import_status_idx" ON "customer_import_jobs" USING btree ("status");
CREATE INDEX IF NOT EXISTS "customer_import_type_idx" ON "customer_import_jobs" USING btree ("data_type"); 