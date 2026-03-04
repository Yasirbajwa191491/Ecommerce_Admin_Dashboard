-- Conditionally create enums only if they don't exist
DO $$ BEGIN
    CREATE TYPE "public"."import_data_type" AS ENUM('customer', 'job');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
    CREATE TYPE "public"."customer_import_status" AS ENUM('queued', 'processing', 'completed', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
    CREATE TYPE "public"."deposit_type" AS ENUM('Fixed', 'Percentage');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
    CREATE TYPE "public"."vehicles_status" AS ENUM('Active', 'Inactive');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"email" text NOT NULL,
	"role" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"inviter_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "member" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text DEFAULT 'member' NOT NULL,
	"status" text DEFAULT 'active',
	"app_id" text DEFAULT 'tms' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "operator" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text,
	"logo" text,
	"plan" text DEFAULT 'free',
	"domain" text,
	"metadata" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"time_zone" text DEFAULT 'Europe/London' NOT NULL,
	"country_code" text,
	"currency" text,
	"test_date_time" timestamp with time zone,
	CONSTRAINT "operator_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "password_reset_token" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	CONSTRAINT "password_reset_token_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"active_operator_id" text,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"email" text NOT NULL,
	"email_verified" boolean NOT NULL,
	"image" text,
	"role" text DEFAULT 'member',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active_operator_id" text,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now(),
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"postcode" text,
	"country" text,
	"payment_terms" boolean DEFAULT false,
	"grouped_invoice" boolean DEFAULT false,
	"status" boolean DEFAULT true NOT NULL,
	"quotes" integer DEFAULT 0,
	"invoices" integer DEFAULT 0,
	"bookings" integer DEFAULT 0,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "customer_import_jobs" (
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
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"business_id" text,
	"first_name" text NOT NULL,
	"last_name" text,
	"email" text NOT NULL,
	"phone" text,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"postcode" text,
	"country" text,
	"notes" text,
	"status" boolean DEFAULT true NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "decline_reasons" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0,
	"type" text NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "driver_pin_reset_token" (
	"id" text PRIMARY KEY NOT NULL,
	"driver_id" text NOT NULL,
	"otp" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "driver_session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	CONSTRAINT "driver_session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "drivers" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text,
	"phone_number" text,
	"email" text NOT NULL,
	"address_line1" text,
	"address_line2" text,
	"city" text,
	"postcode" text,
	"country" text,
	"pin" text,
	"status" text DEFAULT 'Active' NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_login_at" timestamp with time zone,
	"last_login_ip" text,
	"last_login_user_agent" text,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "email_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"editor_content" jsonb NOT NULL,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "email_templates_operator_name_unique" UNIQUE("operator_id","name")
);
--> statement-breakpoint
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
CREATE TABLE "integration_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"stripe_client_id" text,
	"stripe_secret_key" text,
	"stripe_publishable_key" text,
	"stripe_account_id" text,
	"stripe_connected" boolean DEFAULT false,
	"stripe_active" boolean DEFAULT false,
	"stripe_webhook_secret" text,
	"wonderful_api_key" text,
	"wonderful_webhook_secret" text,
	"wonderful_connected" boolean DEFAULT false,
	"wonderful_active" boolean DEFAULT false,
	"xero_config" jsonb,
	"xero_connected" boolean DEFAULT false,
	"xero_active" boolean DEFAULT false,
	"quickbooks_config" jsonb,
	"quickbooks_connected" boolean DEFAULT false,
	"quickbooks_active" boolean DEFAULT false,
	"samara_config" jsonb,
	"samara_connected" boolean DEFAULT false,
	"samara_active" boolean DEFAULT false,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"invoice_id" integer NOT NULL,
	"job_id" integer NOT NULL,
	"nominal_code_id" text,
	"description" text,
	"quantity" integer DEFAULT 0 NOT NULL,
	"unit_cost" bigint DEFAULT 0 NOT NULL,
	"tax_amount" bigint DEFAULT 0 NOT NULL,
	"vat" numeric DEFAULT '0' NOT NULL,
	"vat_type" text,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" serial PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"invoice_date" timestamp with time zone,
	"due_date" timestamp with time zone,
	"purchase_order_number" text,
	"invoice_number" text NOT NULL,
	"type" text DEFAULT 'Single' NOT NULL,
	"total_amount" bigint DEFAULT 0 NOT NULL,
	"due_amount" bigint DEFAULT 0 NOT NULL,
	"paid_amount" bigint DEFAULT 0 NOT NULL,
	"required_deposit" boolean DEFAULT false NOT NULL,
	"deposit_due_date" timestamp with time zone,
	"notes" text,
	"terms" text,
	"status" text DEFAULT 'Unpaid' NOT NULL,
	"sent_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "addresses" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text,
	"first_line_address" text,
	"second_line_address" text,
	"country" text,
	"county" text,
	"post_code" text,
	"latitude" numeric,
	"longitude" numeric,
	"departure_date" timestamp with time zone,
	"arrival_date" timestamp with time zone,
	"passengers" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "driver_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"notes" text,
	"movement_id" integer NOT NULL,
	"driver_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"source_id" text,
	"customer_id" text NOT NULL,
	"customer_reference" text,
	"vehicle_class_id" text,
	"quote_status" text DEFAULT 'New' NOT NULL,
	"booking_status" text DEFAULT 'New' NOT NULL,
	"job_date" timestamp with time zone NOT NULL,
	"quote_decline_reason" text,
	"booking_decline_reason" text,
	"type" text NOT NULL,
	"total_Price" bigint DEFAULT 0 NOT NULL,
	"notes" text,
	"luggage_id" text,
	"journey_type_id" text,
	"prefix" text NOT NULL,
	"import_job_id" text,
	"status_updated_at" timestamp with time zone,
	"cancelled_by" text,
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journeys" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" integer NOT NULL,
	"flight_number" text,
	"notes" text,
	"name" text,
	"is_return" boolean DEFAULT false NOT NULL,
	"total_price" bigint DEFAULT 0,
	"is_flight_enabled" boolean DEFAULT false NOT NULL,
	"collection_address_id" integer,
	"destination_address_id" integer,
	"return_collection_address_id" integer,
	"return_destination_address_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"journey_id" integer NOT NULL,
	"vehicle_id" text,
	"vehicle_type_id" text,
	"price" bigint DEFAULT 0 NOT NULL,
	"vat" text DEFAULT 'income' NOT NULL,
	"vat_type" text,
	"total_Price" bigint DEFAULT 0 NOT NULL,
	"number_of_drivers" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'Unassigned' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vias" (
	"id" serial PRIMARY KEY NOT NULL,
	"journey_id" integer NOT NULL,
	"address_id" integer NOT NULL,
	"type" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "journey_type" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "luggage_type" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"position" integer DEFAULT 0,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "nominal_codes" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"primary" text,
	"title" text NOT NULL,
	"nominal_number" integer NOT NULL,
	"vat" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "nominal_codes_operator_number_unique" UNIQUE("operator_id","nominal_number")
);
--> statement-breakpoint
CREATE TABLE "operator_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"user_id" text,
	"logo_url" text,
	"company_name" text NOT NULL,
	"email" text,
	"sales_email" text,
	"booking_email" text,
	"accounts_email" text,
	"phone" text NOT NULL,
	"vat_number" text,
	"registration_no" text,
	"address" text,
	"address_line2" text,
	"country" text,
	"city" text,
	"post_code" text,
	"deposit_required" boolean DEFAULT false,
	"deposit_percentage" numeric(19, 2) DEFAULT '0',
	"deposit_fixed_amount" numeric(19, 4) DEFAULT '0',
	"deposit_type" "deposit_type" DEFAULT 'Fixed',
	"bank_details" text,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"invoice_id" integer,
	"amount" bigint DEFAULT 0 NOT NULL,
	"payment_date" timestamp with time zone,
	"payment_type" text NOT NULL,
	"stripe_intent_id" text,
	"status" text DEFAULT 'succeeded',
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "source_operator_name_unique" UNIQUE("operator_id","name")
);
--> statement-breakpoint
CREATE TABLE "template_addresses" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text,
	"first_line_address" text,
	"second_line_address" text,
	"country" text,
	"county" text,
	"post_code" text,
	"latitude" numeric,
	"longitude" numeric,
	"departure_date" timestamp with time zone,
	"arrival_date" timestamp with time zone,
	"passengers" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "template_driver_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"notes" text,
	"movement_id" integer NOT NULL,
	"driver_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "template_journeys" (
	"id" serial PRIMARY KEY NOT NULL,
	"template_id" integer NOT NULL,
	"flight_number" text,
	"notes" text,
	"name" text,
	"is_return" boolean DEFAULT false NOT NULL,
	"total_price" bigint DEFAULT 0,
	"is_flight_enabled" boolean DEFAULT false NOT NULL,
	"collection_address_id" integer,
	"destination_address_id" integer,
	"return_collection_address_id" integer,
	"return_destination_address_id" integer,
	"recurring_off_days" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "template_movements" (
	"id" serial PRIMARY KEY NOT NULL,
	"journey_id" integer NOT NULL,
	"vehicle_id" text,
	"vehicle_type_id" text,
	"price" bigint DEFAULT 0 NOT NULL,
	"vat" text DEFAULT 'income' NOT NULL,
	"vat_type" text,
	"total_Price" bigint DEFAULT 0 NOT NULL,
	"number_of_drivers" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'Unassigned' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "template_schedulers" (
	"id" serial PRIMARY KEY NOT NULL,
	"template_id" integer NOT NULL,
	"scheduler_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "template_vias" (
	"id" serial PRIMARY KEY NOT NULL,
	"journey_id" integer NOT NULL,
	"address_id" integer NOT NULL,
	"type" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "templates" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"customer_id" text NOT NULL,
	"operator_id" text NOT NULL,
	"notes" text,
	"source_id" text,
	"vehicle_class_id" text,
	"luggage_id" text,
	"journey_type_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehicle_classes" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"position" integer DEFAULT 0,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "vehicle_type" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"position" integer DEFAULT 0,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" text PRIMARY KEY NOT NULL,
	"operator_id" text NOT NULL,
	"nickname" text NOT NULL,
	"registration_number" text NOT NULL,
	"class" text NOT NULL,
	"type" text NOT NULL,
	"status" "vehicles_status" DEFAULT 'Active' NOT NULL,
	"max_seats" integer,
	"make" text,
	"model" text,
	"fuel_type" text,
	"vin" text,
	"created_by" text NOT NULL,
	"updated_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_inviter_id_user_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member" ADD CONSTRAINT "member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operator" ADD CONSTRAINT "operator_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_token" ADD CONSTRAINT "password_reset_token_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_business_id_businesses_id_fk" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "driver_pin_reset_token" ADD CONSTRAINT "driver_pin_reset_token_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "driver_session" ADD CONSTRAINT "driver_session_user_id_drivers_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_templates" ADD CONSTRAINT "email_templates_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduler_date_ranges" ADD CONSTRAINT "scheduler_date_ranges_scheduler_id_schedulers_id_fk" FOREIGN KEY ("scheduler_id") REFERENCES "public"."schedulers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD CONSTRAINT "integration_settings_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD CONSTRAINT "integration_settings_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "integration_settings" ADD CONSTRAINT "integration_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_nominal_code_id_nominal_codes_id_fk" FOREIGN KEY ("nominal_code_id") REFERENCES "public"."nominal_codes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "driver_movements" ADD CONSTRAINT "driver_movements_movement_id_movements_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."movements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "driver_movements" ADD CONSTRAINT "driver_movements_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_vehicle_class_id_vehicle_classes_id_fk" FOREIGN KEY ("vehicle_class_id") REFERENCES "public"."vehicle_classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_luggage_id_luggage_type_id_fk" FOREIGN KEY ("luggage_id") REFERENCES "public"."luggage_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_journey_type_id_journey_type_id_fk" FOREIGN KEY ("journey_type_id") REFERENCES "public"."journey_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_cancelled_by_user_id_fk" FOREIGN KEY ("cancelled_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_collection_address_id_addresses_id_fk" FOREIGN KEY ("collection_address_id") REFERENCES "public"."addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_destination_address_id_addresses_id_fk" FOREIGN KEY ("destination_address_id") REFERENCES "public"."addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_return_collection_address_id_addresses_id_fk" FOREIGN KEY ("return_collection_address_id") REFERENCES "public"."addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "journeys" ADD CONSTRAINT "journeys_return_destination_address_id_addresses_id_fk" FOREIGN KEY ("return_destination_address_id") REFERENCES "public"."addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_journey_id_journeys_id_fk" FOREIGN KEY ("journey_id") REFERENCES "public"."journeys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "movements" ADD CONSTRAINT "movements_vehicle_type_id_vehicle_type_id_fk" FOREIGN KEY ("vehicle_type_id") REFERENCES "public"."vehicle_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vias" ADD CONSTRAINT "vias_journey_id_journeys_id_fk" FOREIGN KEY ("journey_id") REFERENCES "public"."journeys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vias" ADD CONSTRAINT "vias_address_id_addresses_id_fk" FOREIGN KEY ("address_id") REFERENCES "public"."addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operator_settings" ADD CONSTRAINT "operator_settings_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "operator_settings" ADD CONSTRAINT "operator_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_driver_movements" ADD CONSTRAINT "template_driver_movements_movement_id_template_movements_id_fk" FOREIGN KEY ("movement_id") REFERENCES "public"."template_movements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_driver_movements" ADD CONSTRAINT "template_driver_movements_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "public"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_journeys" ADD CONSTRAINT "template_journeys_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_journeys" ADD CONSTRAINT "template_journeys_collection_address_id_template_addresses_id_fk" FOREIGN KEY ("collection_address_id") REFERENCES "public"."template_addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_journeys" ADD CONSTRAINT "template_journeys_destination_address_id_template_addresses_id_fk" FOREIGN KEY ("destination_address_id") REFERENCES "public"."template_addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_journeys" ADD CONSTRAINT "template_journeys_return_collection_address_id_template_addresses_id_fk" FOREIGN KEY ("return_collection_address_id") REFERENCES "public"."template_addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_journeys" ADD CONSTRAINT "template_journeys_return_destination_address_id_template_addresses_id_fk" FOREIGN KEY ("return_destination_address_id") REFERENCES "public"."template_addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_movements" ADD CONSTRAINT "template_movements_journey_id_template_journeys_id_fk" FOREIGN KEY ("journey_id") REFERENCES "public"."template_journeys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_movements" ADD CONSTRAINT "template_movements_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_movements" ADD CONSTRAINT "template_movements_vehicle_type_id_vehicle_type_id_fk" FOREIGN KEY ("vehicle_type_id") REFERENCES "public"."vehicle_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_schedulers" ADD CONSTRAINT "template_schedulers_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_schedulers" ADD CONSTRAINT "template_schedulers_scheduler_id_schedulers_id_fk" FOREIGN KEY ("scheduler_id") REFERENCES "public"."schedulers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_vias" ADD CONSTRAINT "template_vias_journey_id_template_journeys_id_fk" FOREIGN KEY ("journey_id") REFERENCES "public"."template_journeys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template_vias" ADD CONSTRAINT "template_vias_address_id_template_addresses_id_fk" FOREIGN KEY ("address_id") REFERENCES "public"."template_addresses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_vehicle_class_id_vehicle_classes_id_fk" FOREIGN KEY ("vehicle_class_id") REFERENCES "public"."vehicle_classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_luggage_id_luggage_type_id_fk" FOREIGN KEY ("luggage_id") REFERENCES "public"."luggage_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_journey_type_id_journey_type_id_fk" FOREIGN KEY ("journey_type_id") REFERENCES "public"."journey_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_operator_id_operator_id_fk" FOREIGN KEY ("operator_id") REFERENCES "public"."operator"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_class_vehicle_classes_id_fk" FOREIGN KEY ("class") REFERENCES "public"."vehicle_classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_type_vehicle_type_id_fk" FOREIGN KEY ("type") REFERENCES "public"."vehicle_type"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "business_operator_idx" ON "businesses" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "business_email_idx" ON "businesses" USING btree ("email");--> statement-breakpoint
CREATE INDEX "business_phone_idx" ON "businesses" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "customer_import_operator_idx" ON "customer_import_jobs" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "customer_import_status_idx" ON "customer_import_jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "customer_import_type_idx" ON "customer_import_jobs" USING btree ("data_type");--> statement-breakpoint
CREATE INDEX "customer_business_idx" ON "customers" USING btree ("business_id");--> statement-breakpoint
CREATE INDEX "customer_operator_idx" ON "customers" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "customer_email_idx" ON "customers" USING btree ("email");--> statement-breakpoint
CREATE INDEX "customer_phone_idx" ON "customers" USING btree ("phone");--> statement-breakpoint
CREATE INDEX "customer_status_idx" ON "customers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "decline_reasons_operator_idx" ON "decline_reasons" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "decline_reasons_operator_name_idx" ON "decline_reasons" USING btree ("operator_id","name");--> statement-breakpoint
CREATE INDEX "driver_pin_reset_driver_idx" ON "driver_pin_reset_token" USING btree ("driver_id");--> statement-breakpoint
CREATE INDEX "drivers_operator_idx" ON "drivers" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "drivers_email_idx" ON "drivers" USING btree ("email");--> statement-breakpoint
CREATE INDEX "email_templates_operator_idx" ON "email_templates" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "email_templates_name_idx" ON "email_templates" USING btree ("name");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_scheduler_id_idx" ON "scheduler_date_ranges" USING btree ("scheduler_id");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_date_range_idx" ON "scheduler_date_ranges" USING btree ("from_date","to_date");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_from_date_idx" ON "scheduler_date_ranges" USING btree ("from_date");--> statement-breakpoint
CREATE INDEX "scheduler_date_ranges_to_date_idx" ON "scheduler_date_ranges" USING btree ("to_date");--> statement-breakpoint
CREATE INDEX "schedulers_name_idx" ON "schedulers" USING btree ("name");--> statement-breakpoint
CREATE INDEX "schedulers_active_idx" ON "schedulers" USING btree ("active");--> statement-breakpoint
CREATE INDEX "schedulers_date_range_idx" ON "schedulers" USING btree ("start_date","end_date");--> statement-breakpoint
CREATE INDEX "schedulers_start_date_idx" ON "schedulers" USING btree ("start_date");--> statement-breakpoint
CREATE INDEX "schedulers_end_date_idx" ON "schedulers" USING btree ("end_date");--> statement-breakpoint
CREATE INDEX "invoices_operator_id_idx" ON "invoices" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "invoices_customer_id_idx" ON "invoices" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "invoices_status_idx" ON "invoices" USING btree ("status");--> statement-breakpoint
CREATE INDEX "invoices_type_idx" ON "invoices" USING btree ("type");--> statement-breakpoint
CREATE INDEX "invoices_invoice_date_idx" ON "invoices" USING btree ("invoice_date");--> statement-breakpoint
CREATE INDEX "invoices_total_amount_idx" ON "invoices" USING btree ("total_amount");--> statement-breakpoint
CREATE INDEX "invoices_required_deposit_idx" ON "invoices" USING btree ("required_deposit");--> statement-breakpoint
CREATE INDEX "invoices_deleted_at_idx" ON "invoices" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "invoices_created_at_idx" ON "invoices" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "addresses_location_idx" ON "addresses" USING btree ("latitude","longitude");--> statement-breakpoint
CREATE INDEX "addresses_departure_date_idx" ON "addresses" USING btree ("departure_date");--> statement-breakpoint
CREATE INDEX "addresses_arrival_date_idx" ON "addresses" USING btree ("arrival_date");--> statement-breakpoint
CREATE INDEX "addresses_country_idx" ON "addresses" USING btree ("country");--> statement-breakpoint
CREATE INDEX "addresses_post_code_idx" ON "addresses" USING btree ("post_code");--> statement-breakpoint
CREATE INDEX "driver_movements_movement_id_idx" ON "driver_movements" USING btree ("movement_id");--> statement-breakpoint
CREATE INDEX "driver_movements_driver_id_idx" ON "driver_movements" USING btree ("driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "driver_movements_movement_driver_unique_idx" ON "driver_movements" USING btree ("movement_id","driver_id");--> statement-breakpoint
CREATE INDEX "jobs_operator_id_idx" ON "jobs" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "jobs_customer_id_idx" ON "jobs" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "jobs_vehicle_class_id_idx" ON "jobs" USING btree ("vehicle_class_id");--> statement-breakpoint
CREATE INDEX "jobs_type_status_idx" ON "jobs" USING btree ("type","quote_status","booking_status");--> statement-breakpoint
CREATE INDEX "jobs_job_date_idx" ON "jobs" USING btree ("job_date");--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_prefix_unique_idx" ON "jobs" USING btree ("prefix");--> statement-breakpoint
CREATE INDEX "jobs_status_updated_at_idx" ON "jobs" USING btree ("status_updated_at");--> statement-breakpoint
CREATE INDEX "jobs_cancelled_by_idx" ON "jobs" USING btree ("cancelled_by");--> statement-breakpoint
CREATE INDEX "jobs_created_at_idx" ON "jobs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "journeys_job_id_idx" ON "journeys" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "journeys_collection_address_idx" ON "journeys" USING btree ("collection_address_id");--> statement-breakpoint
CREATE INDEX "journeys_destination_address_idx" ON "journeys" USING btree ("destination_address_id");--> statement-breakpoint
CREATE INDEX "journeys_flight_number_idx" ON "journeys" USING btree ("flight_number");--> statement-breakpoint
CREATE INDEX "movements_journey_id_idx" ON "movements" USING btree ("journey_id");--> statement-breakpoint
CREATE INDEX "movements_vehicle_id_idx" ON "movements" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "movements_vehicle_type_id_idx" ON "movements" USING btree ("vehicle_type_id");--> statement-breakpoint
CREATE INDEX "movements_price_idx" ON "movements" USING btree ("price");--> statement-breakpoint
CREATE INDEX "movements_total_Price_idx" ON "movements" USING btree ("total_Price");--> statement-breakpoint
CREATE INDEX "movements_status_idx" ON "movements" USING btree ("status");--> statement-breakpoint
CREATE INDEX "vias_journey_id_idx" ON "vias" USING btree ("journey_id");--> statement-breakpoint
CREATE INDEX "vias_address_id_idx" ON "vias" USING btree ("address_id");--> statement-breakpoint
CREATE INDEX "vias_type_idx" ON "vias" USING btree ("type");--> statement-breakpoint
CREATE INDEX "vias_journey_type_idx" ON "vias" USING btree ("journey_id","type");--> statement-breakpoint
CREATE INDEX "journey_type_operator_idx" ON "journey_type" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "journey_type_operator_name_idx" ON "journey_type" USING btree ("operator_id","name");--> statement-breakpoint
CREATE INDEX "luggage_type_operator_idx" ON "luggage_type" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "luggage_type_operator_name_idx" ON "luggage_type" USING btree ("operator_id","name");--> statement-breakpoint
CREATE INDEX "nominal_codes_operator_idx" ON "nominal_codes" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "nominal_codes_operator_name_idx" ON "nominal_codes" USING btree ("operator_id","title");--> statement-breakpoint
CREATE INDEX "payments_invoice_id_idx" ON "payments" USING btree ("invoice_id");--> statement-breakpoint
CREATE INDEX "payments_operator_id_idx" ON "payments" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "payments_payment_type_idx" ON "payments" USING btree ("payment_type");--> statement-breakpoint
CREATE INDEX "payments_payment_date_idx" ON "payments" USING btree ("payment_date");--> statement-breakpoint
CREATE INDEX "payments_intent_idx" ON "payments" USING btree ("stripe_intent_id");--> statement-breakpoint
CREATE INDEX "source_operator_idx" ON "source" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "template_addresses_location_idx" ON "template_addresses" USING btree ("latitude","longitude");--> statement-breakpoint
CREATE INDEX "template_addresses_departure_date_idx" ON "template_addresses" USING btree ("departure_date");--> statement-breakpoint
CREATE INDEX "template_addresses_arrival_date_idx" ON "template_addresses" USING btree ("arrival_date");--> statement-breakpoint
CREATE INDEX "template_addresses_country_idx" ON "template_addresses" USING btree ("country");--> statement-breakpoint
CREATE INDEX "template_addresses_post_code_idx" ON "template_addresses" USING btree ("post_code");--> statement-breakpoint
CREATE INDEX "template_driver_movements_movement_id_idx" ON "template_driver_movements" USING btree ("movement_id");--> statement-breakpoint
CREATE INDEX "template_driver_movements_driver_id_idx" ON "template_driver_movements" USING btree ("driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "template_driver_movements_movement_driver_unique_idx" ON "template_driver_movements" USING btree ("movement_id","driver_id");--> statement-breakpoint
CREATE INDEX "template_journeys_template_id_idx" ON "template_journeys" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "template_journeys_collection_address_idx" ON "template_journeys" USING btree ("collection_address_id");--> statement-breakpoint
CREATE INDEX "template_journeys_destination_address_idx" ON "template_journeys" USING btree ("destination_address_id");--> statement-breakpoint
CREATE INDEX "template_journeys_flight_number_idx" ON "template_journeys" USING btree ("flight_number");--> statement-breakpoint
CREATE INDEX "template_movements_journey_id_idx" ON "template_movements" USING btree ("journey_id");--> statement-breakpoint
CREATE INDEX "template_movements_vehicle_id_idx" ON "template_movements" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "template_movements_vehicle_type_id_idx" ON "template_movements" USING btree ("vehicle_type_id");--> statement-breakpoint
CREATE INDEX "template_movements_price_idx" ON "template_movements" USING btree ("price");--> statement-breakpoint
CREATE INDEX "template_movements_total_Price_idx" ON "template_movements" USING btree ("total_Price");--> statement-breakpoint
CREATE INDEX "template_movements_status_idx" ON "template_movements" USING btree ("status");--> statement-breakpoint
CREATE INDEX "template_schedulers_template_id_idx" ON "template_schedulers" USING btree ("template_id");--> statement-breakpoint
CREATE INDEX "template_schedulers_scheduler_id_idx" ON "template_schedulers" USING btree ("scheduler_id");--> statement-breakpoint
CREATE UNIQUE INDEX "template_schedulers_template_scheduler_unique_idx" ON "template_schedulers" USING btree ("template_id","scheduler_id");--> statement-breakpoint
CREATE INDEX "template_vias_journey_id_idx" ON "template_vias" USING btree ("journey_id");--> statement-breakpoint
CREATE INDEX "template_vias_address_id_idx" ON "template_vias" USING btree ("address_id");--> statement-breakpoint
CREATE INDEX "template_vias_type_idx" ON "template_vias" USING btree ("type");--> statement-breakpoint
CREATE INDEX "template_vias_journey_type_idx" ON "template_vias" USING btree ("journey_id","type");--> statement-breakpoint
CREATE INDEX "templates_name_idx" ON "templates" USING btree ("name");--> statement-breakpoint
CREATE INDEX "templates_customer_id_idx" ON "templates" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "templates_operator_id_idx" ON "templates" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "templates_source_id_idx" ON "templates" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "templates_vehicle_class_id_idx" ON "templates" USING btree ("vehicle_class_id");--> statement-breakpoint
CREATE INDEX "templates_luggage_id_idx" ON "templates" USING btree ("luggage_id");--> statement-breakpoint
CREATE INDEX "templates_journey_type_id_idx" ON "templates" USING btree ("journey_type_id");--> statement-breakpoint
CREATE INDEX "templates_created_at_idx" ON "templates" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "vehicle_classes_operator_idx" ON "vehicle_classes" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "vehicle_classes_operator_name_idx" ON "vehicle_classes" USING btree ("operator_id","name");--> statement-breakpoint
CREATE INDEX "vehicle_type_operator_idx" ON "vehicle_type" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "vehicle_type_operator_name_idx" ON "vehicle_type" USING btree ("operator_id","name");--> statement-breakpoint
CREATE INDEX "vehicles_operator_idx" ON "vehicles" USING btree ("operator_id");--> statement-breakpoint
CREATE INDEX "vehicles_registration_idx" ON "vehicles" USING btree ("registration_number");--> statement-breakpoint
CREATE INDEX "vehicles_operator_registration_idx" ON "vehicles" USING btree ("operator_id","registration_number");