import { boolean, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { drivers } from "~/db/schema/drivers-schema";

export const driverPinResetToken = pgTable("driver_pin_reset_token", {
    id: text("id").primaryKey(),
    driverId: text("driver_id").notNull().references(() => drivers.id, { onDelete: "cascade" }),
    otp: text("otp").notNull(), // 6-digit numeric code as string
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    used: boolean("used").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, table => ({
    driverIdx: index("driver_pin_reset_driver_idx").on(table.driverId),
}));

export type DriverPinResetToken = typeof driverPinResetToken.$inferSelect; 