import {
    boolean,
    pgTable,
    text,
    timestamp
} from "drizzle-orm/pg-core";

// 🧑 USERS
export const user = pgTable("user", {
    id: text("id").primaryKey(),
     name: text("name").notNull(),
    firstName: text("first_name"),
    lastName: text("last_name"),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").$defaultFn(() => false).notNull(),
    image: text("image"),
    role: text("role").default("member"), // For Savari admins: 'savari_admin'
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    activeOperatorId: text("active_operator_id"),
});

// 🔐 AUTH COMPONENTS
export const session = pgTable("session", {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }), // Updated for Savari terminology
    activeOperatorId: text("active_operator_id"),
});

export const account = pgTable("account", {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true, mode: "date" }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true, mode: "date" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

export const verification = pgTable("verification", {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow(),
});

// 🏢 OPERATOR (aka Organization)
export const operator = pgTable("operator", {
    id: text("id").primaryKey(), // UUID or slug
    name: text("name").notNull(),
    slug: text("slug").unique(),
    logo: text("logo"),
    plan: text("plan").default("free"),
    domain: text("domain"), // for white-labeling
    metadata: text("metadata"),
    createdBy: text("created_by").references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    timeZone: text("time_zone").default("Europe/London").notNull(), // IANA time zone, e.g., 'Europe/London'
    countryCode: text("country_code"), // ISO country code, e.g., 'GB'
    currency: text("currency"), // Currency code, e.g., 'GBP'
    testDateTime: timestamp("test_date_time", { withTimezone: true, mode: "date" }), // For testing date/time picker
});
// 📧 PASSWORD RESET TOKENS
export const passwordResetToken = pgTable("password_reset_token", {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
});
// 🧑‍🤝‍🧑 MEMBERSHIP
export const memberRoles = ["admin", "member", "owner", "driver"] as const;
export type MemberRole = (typeof memberRoles)[number];

export const member = pgTable("member", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id").notNull().references(() => operator.id, { onDelete: "cascade" }),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: memberRoles }).notNull().default("member"),
    status: text("status").default("active"),
    appId: text("app_id").notNull().default("tms"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
});

// 📧 INVITATIONS
export const invitation = pgTable("invitation", {
    id: text("id").primaryKey(),
    operatorId: text("operator_id").notNull().references(() => operator.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role"),
    status: text("status").default("pending").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    inviterId: text("inviter_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow(),
});

export const authSchema = {
    user,
    session,
    account,
    verification,
    operator,
    member,
    invitation,
    passwordResetToken,
};
