import { z } from "zod";
import { daysOfWeek, type DayOfWeek } from "../../db/schema/scheduler-schema";

// Base scheduler validation schema
export const schedulerSchema = z.object({
    name: z.string().min(1, "Name is required").max(255, "Name must be less than 255 characters"),
    active: z.boolean().default(true),
    startDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid start date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
    endDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid end date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
    recurringOffDays: z.array(z.enum(daysOfWeek)).optional().nullable(),
    offDays: z.array(
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Off day must be in YYYY-MM-DD format")
            .refine((date) => {
                const parsed = new Date(date);
                const isoString = parsed.toISOString();
                const dateOnly = isoString.substring(0, 10);
                return !isNaN(parsed.getTime()) && date === dateOnly;
            }, "Off day must be a valid date")
    ).optional().nullable(),
}).refine((data) => {
    return data.startDate <= data.endDate;
}, {
    message: "End date must be after or equal to start date",
    path: ["endDate"],
});

// Create scheduler schema
export const createSchedulerSchema = schedulerSchema;

// Base scheduler object without refinement for updates
const baseSchedulerSchema = z.object({
    name: z.string().min(1, "Name is required").max(255, "Name must be less than 255 characters"),
    active: z.boolean().default(true),
    startDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid start date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
    endDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid end date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
    recurringOffDays: z.array(z.enum(daysOfWeek)).optional().nullable(),
    offDays: z.array(
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Off day must be in YYYY-MM-DD format")
            .refine((date) => {
                const parsed = new Date(date);
                const isoString = parsed.toISOString();
                const dateOnly = isoString.substring(0, 10);
                return !isNaN(parsed.getTime()) && date === dateOnly;
            }, "Off day must be a valid date")
    ).optional().nullable(),
});

// Update scheduler schema
export const updateSchedulerSchema = baseSchedulerSchema.partial().extend({
    id: z.number().positive(),
});

// Scheduler date range validation schema
export const schedulerDateRangeSchema = z.object({
    schedulerId: z.number().positive("Scheduler ID is required"),
    fromDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid from date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
    toDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid to date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
}).refine((data) => {
    return data.fromDate <= data.toDate;
}, {
    message: "To date must be after or equal to from date",
    path: ["toDate"],
});

// Create scheduler date range schema
export const createSchedulerDateRangeSchema = schedulerDateRangeSchema;

// Base scheduler date range object without refinement for updates
const baseSchedulerDateRangeSchema = z.object({
    schedulerId: z.number().positive("Scheduler ID is required"),
    fromDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid from date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
    toDate: z.union([
        z.string().refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime());
        }, "Invalid to date"),
        z.date()
    ]).transform((date) => typeof date === 'string' ? new Date(date) : date),
});

// Update scheduler date range schema
export const updateSchedulerDateRangeSchema = baseSchedulerDateRangeSchema.partial().extend({
    id: z.number().positive(),
});

// Types
export type CreateSchedulerInput = z.infer<typeof createSchedulerSchema>;
export type UpdateSchedulerInput = z.infer<typeof updateSchedulerSchema>;
export type CreateSchedulerDateRangeInput = z.infer<typeof createSchedulerDateRangeSchema>;
export type UpdateSchedulerDateRangeInput = z.infer<typeof updateSchedulerDateRangeSchema>;

// Helper validation functions
export const validateDayOfWeek = (day: string): day is DayOfWeek => {
    return daysOfWeek.includes(day as DayOfWeek);
};

export const validateDateRange = (startDate: string | Date, endDate: string | Date): boolean => {
    const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
    const end = typeof endDate === 'string' ? new Date(endDate) : endDate;
    return !isNaN(start.getTime()) && !isNaN(end.getTime()) && start <= end;
};

// Off days validation schemas
export const offDaysArraySchema = z.array(
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Off day must be in YYYY-MM-DD format")
        .refine((date) => {
            const parsed = new Date(date);
            return !isNaN(parsed.getTime()) && date === parsed.toISOString().split('T')[0];
        }, "Off day must be a valid date")
);

export const addOffDaysSchema = z.object({
    schedulerId: z.number().positive("Scheduler ID is required"),
    offDays: offDaysArraySchema.min(1, "At least one off day is required"),
});

export const removeOffDaysSchema = z.object({
    schedulerId: z.number().positive("Scheduler ID is required"),
    offDaysToRemove: offDaysArraySchema.min(1, "At least one off day is required"),
});

// Helper validation functions for off days
export const validateOffDay = (date: string): boolean => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsed = new Date(date);
    const isoString = parsed.toISOString();
    const dateOnly = isoString.substring(0, 10);
    return !isNaN(parsed.getTime()) && date === dateOnly;
};

export const validateOffDaysArray = (offDays: string[]): boolean => {
    return offDays.every(validateOffDay);
};

// Types for off days operations
export type AddOffDaysInput = z.infer<typeof addOffDaysSchema>;
export type RemoveOffDaysInput = z.infer<typeof removeOffDaysSchema>;