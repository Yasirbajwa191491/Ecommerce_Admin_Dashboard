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
CREATE INDEX "templates_created_at_idx" ON "templates" USING btree ("created_at");