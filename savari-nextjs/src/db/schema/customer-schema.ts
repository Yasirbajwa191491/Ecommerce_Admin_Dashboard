import { relations } from "drizzle-orm";
import { boolean, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { businesses } from "./business-schema";

export const customers = pgTable("customers", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id").notNull(),
    businessId: text("business_id").references(() => businesses.id),

    firstName: text("first_name").notNull(),
    lastName: text("last_name"),
    email: text("email").notNull(),
    phone: text("phone"),

    addressLine1: text("address_line1"),
    addressLine2: text("address_line2"),
    city: text("city"),
    postcode: text("postcode"),
    country: text("country"),

    notes: text("notes"),

    status: boolean("status").notNull().default(true),

    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    businessIdx: index("customer_business_idx").on(table.businessId),
    operatorIdx: index("customer_operator_idx").on(table.operatorId),
    emailIdx: index("customer_email_idx").on(table.email),
    phoneIdx: index("customer_phone_idx").on(table.phone),
    statusIdx: index("customer_status_idx").on(table.status),
}));

// Define the relations
export const customersRelations = relations(customers, ({ one }) => ({
    business: one(businesses, {
        fields: [customers.businessId],
        references: [businesses.id],
    }),
}));

export type Customer = typeof customers.$inferSelect & {
    business?: typeof businesses.$inferSelect;
};
export type NewCustomer = typeof customers.$inferInsert;