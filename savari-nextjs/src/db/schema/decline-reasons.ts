import { index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const DeclineReasonType = {
    BOOKINGS: 'bookings',
    QUOTES: 'quotes',
} as const;

export type DeclineReasonType = typeof DeclineReasonType[keyof typeof DeclineReasonType];

export const declineReasons = pgTable("decline_reasons", {
    id: text("id").primaryKey(), // UUID
    operatorId: text("operator_id").notNull(), // tenant ID
    name: text("name").notNull(),
    position: integer("position").default(0), // for reordering
    type: text("type", { enum: ['bookings', 'quotes'] }).notNull(),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("decline_reasons_operator_idx").on(table.operatorId),
    uniqueNamePerOperator: index("decline_reasons_operator_name_idx").on(table.operatorId, table.name),
}));
