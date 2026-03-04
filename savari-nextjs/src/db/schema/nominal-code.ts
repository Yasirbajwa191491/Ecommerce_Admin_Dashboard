import { index, integer, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";

export const nominalCodes = pgTable("nominal_codes", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id").notNull(),
    primary: text("primary"),
    title: text("title").notNull(),
    nominalNumber: integer("nominal_number").notNull(),
    vat: text("vat").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    createdBy: text("created_by").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedBy: text("updated_by").notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),

}, (table) => ({
    operatorIdx: index("nominal_codes_operator_idx").on(table.operatorId),
    uniqueNamePerOperator: index("nominal_codes_operator_name_idx").on(table.operatorId, table.title),
    uniqueNumberPerOperator: unique("nominal_codes_operator_number_unique").on(table.operatorId, table.nominalNumber),
}));
