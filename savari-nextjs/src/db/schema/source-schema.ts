import { index, integer, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

export const source = pgTable("source", {
    id: text("id").primaryKey(), // UUID
    operatorId: text("operator_id").notNull(), // tenant ID
    name: text("name").notNull(),
    position: integer("position").default(0), // for reordering
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("source_operator_idx").on(table.operatorId),
    uniqueNamePerOperator: unique("source_operator_name_unique").on(table.operatorId, table.name),
}));
