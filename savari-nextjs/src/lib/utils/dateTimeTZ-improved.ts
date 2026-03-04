import { DateTime } from "luxon";

/**
 * Improved date/time utilities with better type safety and consistency
 * 
 * Key principles:
 * - Always store dates as UTC Date objects or ISO strings
 * - Always display dates in the operator's timezone
 * - Use consistent types throughout the application
 * - Provide clear error handling
 */

/**
 * Convert operator timezone input to UTC Date object for database storage
 * 
 * @param date - Local date in operator timezone
 * @param time - Time string in "HH:mm" format (optional)
 * @param operatorTimeZone - IANA timezone identifier
 * @returns UTC Date object for database storage
 */
export function toUtcDate(
    date: Date,
    time?: string,
    operatorTimeZone?: string
): Date {
    if (!operatorTimeZone) {
        throw new Error("Operator timezone is required");
    }

    let localDateTime = DateTime.fromJSDate(date, { zone: operatorTimeZone });

    if (time) {
        const timeParts = time.split(':').map(Number);
        if (timeParts.length !== 2) {
            throw new Error("Invalid time format. Use HH:mm format");
        }
        const hours = timeParts[0]!;
        const minutes = timeParts[1]!;
        if (isNaN(hours) || isNaN(minutes)) {
            throw new Error("Invalid time format. Use HH:mm format");
        }
        localDateTime = localDateTime.set({ hour: hours, minute: minutes });
    }

    return localDateTime.toUTC().toJSDate();
}

/**
 * Convert UTC Date object to operator timezone for display
 * 
 * @param date - UTC Date object or ISO string from database
 * @param operatorTimeZone - IANA timezone identifier
 * @param format - Luxon format string (default: "dd/MM/yyyy HH:mm")
 * @returns Formatted string in operator timezone
 */
export function toOperatorDisplay(
    date: Date | string,
    operatorTimeZone?: string,
    format: string = "dd/MM/yyyy HH:mm"
): string {
    if (!operatorTimeZone) {
        throw new Error("Operator timezone is required");
    }

    const utcDateTime = typeof date === "string"
        ? DateTime.fromISO(date, { zone: "utc" })
        : DateTime.fromJSDate(date, { zone: "utc" });

    if (!utcDateTime.isValid) {
        throw new Error("Invalid date provided");
    }

    return utcDateTime.setZone(operatorTimeZone).toFormat(format);
}

/**
 * Convert UTC Date object to operator timezone Date object for form inputs
 * 
 * @param utcDate - UTC Date object from database
 * @param operatorTimeZone - IANA timezone identifier
 * @returns Date object in operator timezone for form inputs
 */
export function toOperatorDate(
    utcDate: Date,
    operatorTimeZone?: string
): Date {
    if (!operatorTimeZone) {
        throw new Error("Operator timezone is required");
    }

    const utcDateTime = DateTime.fromJSDate(utcDate, { zone: "utc" });
    return utcDateTime.setZone(operatorTimeZone).toJSDate();
}

/**
 * Get current date/time in operator timezone
 * 
 * @param operatorTimeZone - IANA timezone identifier
 * @returns Current DateTime object in operator timezone
 */
export function nowInOperatorTimezone(operatorTimeZone?: string): DateTime {
    if (!operatorTimeZone) {
        throw new Error("Operator timezone is required");
    }

    return DateTime.now().setZone(operatorTimeZone);
}

/**
 * Validate and parse date input
 * 
 * @param date - Date input of various types
 * @returns Valid Date object or null if invalid
 */
export function parseDate(date: unknown): Date | null {
    if (date instanceof Date && !isNaN(date.getTime())) {
        return date;
    }

    if (typeof date === "string") {
        const parsed = DateTime.fromISO(date);
        if (parsed.isValid) {
            return parsed.toJSDate();
        }
    }

    if (typeof date === "number") {
        const parsed = DateTime.fromMillis(date);
        if (parsed.isValid) {
            return parsed.toJSDate();
        }
    }

    return null;
}

/**
 * Create date range queries for database operations
 * 
 * @param startDate - Start date in operator timezone
 * @param endDate - End date in operator timezone  
 * @param operatorTimeZone - IANA timezone identifier
 * @returns Object with UTC start and end dates for database queries
 */
export function createDateRange(
    startDate: Date,
    endDate: Date,
    operatorTimeZone?: string
): { startUtc: Date; endUtc: Date } {
    if (!operatorTimeZone) {
        throw new Error("Operator timezone is required");
    }

    const startUtc = toUtcDate(startDate, "00:00", operatorTimeZone);
    const endUtc = toUtcDate(endDate, "23:59", operatorTimeZone);

    return { startUtc, endUtc };
}

/**
 * Format utilities for common date/time displays
 */
export const formatters = {
    date: (date: Date | string, operatorTimeZone: string) =>
        toOperatorDisplay(date, operatorTimeZone, "dd/MM/yyyy"),

    time: (date: Date | string, operatorTimeZone: string) =>
        toOperatorDisplay(date, operatorTimeZone, "HH:mm"),

    dateTime: (date: Date | string, operatorTimeZone: string) =>
        toOperatorDisplay(date, operatorTimeZone, "dd/MM/yyyy HH:mm"),

    dateTimeShort: (date: Date | string, operatorTimeZone: string) =>
        toOperatorDisplay(date, operatorTimeZone, "dd/MM/yy HH:mm"),

    iso: (date: Date | string, operatorTimeZone: string) =>
        toOperatorDisplay(date, operatorTimeZone, "yyyy-MM-dd'T'HH:mm:ss"),
};

/**
 * Type guards for date validation
 */
export function isValidDate(date: unknown): date is Date {
    return date instanceof Date && !isNaN(date.getTime());
}

export function isValidDateString(dateString: unknown): dateString is string {
    return typeof dateString === "string" && DateTime.fromISO(dateString).isValid;
}

// Legacy function aliases for backward compatibility
// These will be deprecated in favor of the new functions above
export const toUtcIso = (date: Date, time: string, timeZone: string) => {
    return toUtcDate(date, time, timeZone).toISOString();
};

export const toZonedDisplay = (date: string | Date, timeZone: string, formatString?: string) => {
    return toOperatorDisplay(date, timeZone, formatString);
}; 