import { boolean, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const businesses = pgTable("businesses", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    addressLine1: text("address_line1"),
    addressLine2: text("address_line2"),
    city: text("city"),
    postcode: text("postcode"),
    country: text("country"),
    paymentTerms: boolean("payment_terms").default(false),
    groupedInvoice: boolean("grouped_invoice").default(false),
    status: boolean("status").notNull().default(true),
    quotes: integer("quotes").default(0),
    invoices: integer("invoices").default(0),
    bookings: integer("bookings").default(0),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    operatorIdx: index("business_operator_idx").on(table.operatorId),
    emailIdx: index("business_email_idx").on(table.email),
    phoneIdx: index("business_phone_idx").on(table.phone),
}));