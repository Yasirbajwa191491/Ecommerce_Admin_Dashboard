import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const vehicleType = pgTable("vehicle_type", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    position: integer("position").default(0),

    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("vehicle_type_operator_idx").on(table.operatorId),
    uniqueNamePerOperator: index("vehicle_type_operator_name_idx").on(table.operatorId, table.name),
}));
