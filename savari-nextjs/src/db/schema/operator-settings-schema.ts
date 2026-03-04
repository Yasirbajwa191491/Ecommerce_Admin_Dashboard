
import { boolean, decimal, pgEnum, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { operator, user } from "./auth-schema";

export const depositTypeEnum = pgEnum("deposit_type", ["Fixed", "Percentage"]);

export const operatorSetting = pgTable("operator_settings", {
    id: text("id").primaryKey(),

    operatorId: text("operator_id")
        .references(() => operator.id)
        .notNull(),

    userId: text("user_id")
        .references(() => user.id),
    logoUrl: text("logo_url"),
    companyName: text("company_name").notNull(),
    email: text("email"),
    salesEmail: text("sales_email"),
    bookingEmail: text("booking_email"),
    accountsEmail: text("accounts_email"),
    phone: text("phone").notNull(),
    vatNumber: text("vat_number"),
    registrationNo: text("registration_no"),
    address: text("address"),
    addressLine2: text("address_line2"),
    country: text("country"),
    city: text("city"),
    postCode: text("post_code"),
    depositRequired: boolean("deposit_required").default(false),
    depositPercentage: decimal("deposit_percentage", { precision: 19, scale: 2 }).default("0"),
    depositFixedAmount: decimal("deposit_fixed_amount", { precision: 19, scale: 4 }).default("0"),
    depositType: depositTypeEnum("deposit_type").default("Fixed"),
    bankDetails: text("bank_details"),
    createdBy: text("created_by").notNull(),
    updatedBy: text("updated_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});