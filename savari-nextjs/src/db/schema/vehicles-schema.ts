import { index, integer, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { operator } from "./auth-schema";
import { vehicleClasses } from "./vehicle-classes-schema";
import { vehicleType } from "./vehicle-type-schema";

// Define the vehicles status enum
export const vehiclesStatusEnum = pgEnum("vehicles_status", ["Active", "Inactive"]);

export const vehicles = pgTable("vehicles", {
    id: text("id").primaryKey(), // UUID
    operatorId: text("operator_id")
        .references(() => operator.id)
        .notNull(), // tenant ID

    // Required fields
    nickname: text("nickname").notNull(),
    registrationNumber: text("registration_number").notNull(),
    class: text("class").references(() => vehicleClasses.id).notNull(),
    type: text("type").references(() => vehicleType.id).notNull(),
    status: vehiclesStatusEnum("status").default("Active").notNull(),

    // Optional fields
    maxSeats: integer("max_seats"),
    make: text("make"),
    model: text("model"),
    fuelType: text("fuel_type"),
    vin: text("vin"),

    // Audit fields (following pattern from other schemas)
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    // Indexes for better query performance
    operatorIdx: index("vehicles_operator_idx").on(table.operatorId),
    registrationIdx: index("vehicles_registration_idx").on(table.registrationNumber),
    // Ensure registration numbers are unique per operator
    uniqueRegPerOperator: index("vehicles_operator_registration_idx").on(table.operatorId, table.registrationNumber),
}));

export const vehiclesSchema = {
    vehicles
}; 