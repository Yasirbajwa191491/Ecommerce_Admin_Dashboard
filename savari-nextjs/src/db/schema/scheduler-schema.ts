import { relations } from "drizzle-orm";
import {
    boolean,
    index,
    integer,
    jsonb,
    pgTable,
    serial,
    text,
    timestamp
} from "drizzle-orm/pg-core";

// Day of week enum for recurring off days
export const daysOfWeek = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
] as const;
export type DayOfWeek = (typeof daysOfWeek)[number];

// 📅 SCHEDULERS TABLE
export const schedulers = pgTable("schedulers", {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    startDate: timestamp("start_date", { withTimezone: true, mode: "date" }).notNull(),
    endDate: timestamp("end_date", { withTimezone: true, mode: "date" }).notNull(),
    // Array of recurring off days (e.g., ["Monday", "Tuesday"])
    recurringOffDays: jsonb("recurring_off_days").$type<DayOfWeek[]>(),
    // Array of specific off dates (e.g., ["2025-12-25", "2025-01-01"])
    // This will store all calculated off days between start and end date
    offDays: jsonb("off_days").$type<string[]>(), // ISO date strings
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    nameIdx: index("schedulers_name_idx").on(table.name),
    activeIdx: index("schedulers_active_idx").on(table.active),
    dateRangeIdx: index("schedulers_date_range_idx").on(table.startDate, table.endDate),
    startDateIdx: index("schedulers_start_date_idx").on(table.startDate),
    endDateIdx: index("schedulers_end_date_idx").on(table.endDate),
}));

// 📊 SCHEDULER DATE RANGES TABLE
export const schedulerDateRanges = pgTable("scheduler_date_ranges", {
    id: serial("id").primaryKey(),
    schedulerId: integer("scheduler_id").notNull().references(() => schedulers.id, { onDelete: "cascade" }),
    fromDate: timestamp("from_date", { withTimezone: true, mode: "date" }).notNull(),
    toDate: timestamp("to_date", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    schedulerIdIdx: index("scheduler_date_ranges_scheduler_id_idx").on(table.schedulerId),
    dateRangeIdx: index("scheduler_date_ranges_date_range_idx").on(table.fromDate, table.toDate),
    fromDateIdx: index("scheduler_date_ranges_from_date_idx").on(table.fromDate),
    toDateIdx: index("scheduler_date_ranges_to_date_idx").on(table.toDate),
}));

// 🔗 DRIZZLE RELATIONS
export const schedulersRelations = relations(schedulers, ({ many }) => ({
    dateRanges: many(schedulerDateRanges),
}));

export const schedulerDateRangesRelations = relations(schedulerDateRanges, ({ one }) => ({
    scheduler: one(schedulers, {
        fields: [schedulerDateRanges.schedulerId],
        references: [schedulers.id],
    }),
}));

// 🛠️ HELPER FUNCTIONS

/**
 * Check if a specific date is an off day for a scheduler
 */
export function isOffDay(date: string, offDays: string[]): boolean {
    return offDays.includes(date);
}

/**
 * Get day of week from date string
 */
export function getDayOfWeek(dateString: string): DayOfWeek {
    const date = new Date(dateString);
    const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
    return dayName as DayOfWeek;
}

/**
 * Validate date range
 */
export function isValidDateRange(startDate: string | Date, endDate: string | Date): boolean {
    const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
    const end = typeof endDate === 'string' ? new Date(endDate) : endDate;
    return start <= end;
}

// Export schema
export const schedulerSchema = {
    schedulers,
    schedulerDateRanges,
    // Relations
    schedulersRelations,
    schedulerDateRangesRelations,
    // Helper functions
    isOffDay,
    getDayOfWeek,
    isValidDateRange,
    // Types
    daysOfWeek,
};