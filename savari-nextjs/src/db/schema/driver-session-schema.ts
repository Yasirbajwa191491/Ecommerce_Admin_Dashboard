import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { drivers } from "./drivers-schema";

// 👤 DRIVER SESSIONS (Better-Auth compatible)
export const driverSession = pgTable("driver_session", {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    // Keep the column name `user_id` to satisfy Better-Auth expectations but point FK to drivers.id
    userId: text("user_id").notNull().references(() => drivers.id, { onDelete: "cascade" }),
}); 