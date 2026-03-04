import { relations } from "drizzle-orm";
import { bigint, index, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { authSchema } from "./auth-schema";
import { invoices } from "./invoice-schema";

// Payment type enum
export const paymentTypes = ["Cash", "Card", "Cheque", "Bank Transfer"] as const;
export type PaymentType = (typeof paymentTypes)[number];

// 💳 PAYMENTS TABLE
export const payments = pgTable("payments", {
    id: serial("id").primaryKey(),
    operatorId: text("operator_id").notNull().references(() => authSchema.operator.id, { onDelete: "cascade" }),
    invoiceId: integer("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
    amount: bigint("amount", { mode: "number" }).notNull().default(0),
    paymentDate: timestamp("payment_date", { withTimezone: true, mode: "date" }),
    paymentType: text("payment_type", { enum: paymentTypes }).notNull(),
    // provider & currency removed per requirements
    stripeIntentId: text("stripe_intent_id"),
    status: text("status").default("succeeded"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    invoiceIdIdx: index("payments_invoice_id_idx").on(table.invoiceId),
    operatorIdIdx: index("payments_operator_id_idx").on(table.operatorId),
    paymentTypeIdx: index("payments_payment_type_idx").on(table.paymentType),
    paymentDateIdx: index("payments_payment_date_idx").on(table.paymentDate),
    intentIdx: index("payments_intent_idx").on(table.stripeIntentId),
}));

// 🔗 RELATIONS
export const paymentsRelations = relations(payments, ({ one }) => ({
    operator: one(authSchema.operator, {
        fields: [payments.operatorId],
        references: [authSchema.operator.id],
    }),
    invoice: one(invoices, {
        fields: [payments.invoiceId],
        references: [invoices.id],
    }),
}));

export const paymentSchema = {
    payments,
    paymentsRelations,
    paymentTypes,
}; 