CREATE TABLE "scheduler_date_ranges" (
	"id" serial PRIMARY KEY NOT NULL,
	"scheduler_id" integer NOT NULL,
	"from_date" timestamp with time zone NOT NULL,
	"to_date" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schedulers" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"start_date" timestamp with time zone NOT NULL,
	"end_date" timestamp with time zone NOT NULL,
	"recurring_off_days" jsonb,
	"off_days" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "scheduler_date_ranges" ADD CONSTRAINT "scheduler_date_ranges_scheduler_id_schedulers_id_fk" FOREIGN KEY ("scheduler_id") REFERENCES "public"."schedulers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_scheduler_id_idx" ON "scheduler_date_ranges" USING btree ("scheduler_id");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_date_range_idx" ON "scheduler_date_ranges" USING btree ("from_date","to_date");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_from_date_idx" ON "scheduler_date_ranges" USING btree ("from_date");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_to_date_idx" ON "scheduler_date_ranges" USING btree ("to_date");--> statement-breakpoint
CREATE INDEX "schedulers_name_idx" ON "schedulers" USING btree ("name");--> statement-breakpoint
CREATE INDEX "schedulers_active_idx" ON "schedulers" USING btree ("active");--> statement-breakpoint
CREATE INDEX "schedulers_date_range_idx" ON "schedulers" USING btree ("start_date","end_date");--> statement-breakpoint
CREATE INDEX "schedulers_start_date_idx" ON "schedulers" USING btree ("start_date");--> statement-breakpoint
CREATE INDEX "schedulers_end_date_idx" ON "schedulers" USING btree ("end_date");