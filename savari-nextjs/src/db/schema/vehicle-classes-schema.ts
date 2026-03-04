import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const vehicleClasses = pgTable("vehicle_classes", {
    id: text("id").primaryKey(), // UUID
    operatorId: text("operator_id").notNull(), // tenant/org
    name: text("name").notNull(),
    description: text("description"),

    position: integer("position").default(0), // for drag-and-drop reordering

    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("vehicle_classes_operator_idx").on(table.operatorId),
    uniqueNamePerOperator: index("vehicle_classes_operator_name_idx").on(table.operatorId, table.name),
}));
