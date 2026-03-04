DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'movements' AND column_name = 'status') THEN
        ALTER TABLE "movements" ADD COLUMN "status" text DEFAULT 'Unassigned' NOT NULL;
    END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'vehicles_class_vehicle_classes_id_fk') THEN
        ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_class_vehicle_classes_id_fk" FOREIGN KEY ("class") REFERENCES "public"."vehicle_classes"("id") ON DELETE no action ON UPDATE no action;
    END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'vehicles_type_vehicle_type_id_fk') THEN
        ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_type_vehicle_type_id_fk" FOREIGN KEY ("type") REFERENCES "public"."vehicle_type"("id") ON DELETE no action ON UPDATE no action;
    END IF;
END $$;--> statement-breakpoint
DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'movements_status_idx') THEN
        CREATE INDEX "movements_status_idx" ON "movements" USING btree ("status");
    END IF;
END $$;--> statement-breakpoint
ALTER TABLE "jobs" DROP COLUMN "name";