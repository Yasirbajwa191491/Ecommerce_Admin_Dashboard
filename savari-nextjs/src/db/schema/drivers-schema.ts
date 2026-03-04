import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const drivers = pgTable("drivers", {
    id: text("id").primaryKey(), // UUID
    operatorId: text("operator_id").notNull(), // tenant ID
    firstName: text("first_name").notNull(),
    lastName: text("last_name"),
    phoneNumber: text("phone_number"),
    email: text("email").notNull(),
    addressLine1: text("address_line1"),
    addressLine2: text("address_line2"),
    city: text("city"),
    postcode: text("postcode"),
    country: text("country"),
    pin: text("pin"),
    status: text("status", { enum: ["Active", "Inactive"] }).default("Active").notNull(),

    // Audit fields
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true, mode: "date" }),
    lastLoginIp: text("last_login_ip"),
    lastLoginUserAgent: text("last_login_user_agent"),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
}, (table) => ({
    // Indexes
    operatorIdx: index("drivers_operator_idx").on(table.operatorId),
    emailIdx: index("drivers_email_idx").on(table.email),
}));
