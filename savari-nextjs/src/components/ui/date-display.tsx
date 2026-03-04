"use client"

import { DateTime } from "luxon";
import { cn } from "~/lib/utils";

interface DateDisplayProps {
    date: Date | string | number | null | undefined;
    operatorTimeZone?: string; // Made optional for backward compatibility
    timeZone?: string; // Legacy prop for backward compatibility
    className?: string;
    formatString?: string;
    format?: string; // New prop name
}

/**
 * Improved DateDisplay component with simplified logic
 * 
 * Key improvements:
 * - Consistent handling of Date objects, ISO strings, and milliseconds
 * - Proper timezone conversion using operator's timezone
 * - Clear error handling
 * - Better type safety
 * - Backward compatibility with existing props
 */
export function DateDisplay({
    date,
    operatorTimeZone,
    timeZone, // Legacy prop
    className,
    formatString, // Legacy prop
    format,
}: DateDisplayProps) {
    if (!date) {
        return <span className={cn(className, "text-muted-foreground")}>-</span>;
    }

    // Use operatorTimeZone if provided, fallback to timeZone for backward compatibility
    const timezone = operatorTimeZone || timeZone || "UTC";

    // Use format if provided, fallback to formatString for backward compatibility, then default
    const displayFormat = format || formatString || "dd/MM/yy HH:mm";

    try {
        // Convert input to Luxon DateTime in UTC
        let utcDateTime: DateTime;

        if (typeof date === "number") {
            // Handle milliseconds
            utcDateTime = DateTime.fromMillis(date, { zone: "utc" });
        } else if (typeof date === "string") {
            // Handle ISO strings
            utcDateTime = DateTime.fromISO(date, { zone: "utc" });
        } else if (date instanceof Date) {
            // Handle Date objects
            utcDateTime = DateTime.fromJSDate(date, { zone: "utc" });
        } else {
            return <span className={cn(className, "text-muted-foreground")}>Invalid date</span>;
        }

        if (!utcDateTime.isValid) {
            return <span className={cn(className, "text-muted-foreground")}>Invalid date</span>;
        }

        // Convert to operator timezone and format
        const displayString = utcDateTime.setZone(timezone).toFormat(displayFormat);

        return <span className={className}>{displayString}</span>;
    } catch (error) {
        return <span className={cn(className, "text-muted-foreground")}>Invalid date</span>;
    }
}

/**
 * Specialized components for common use cases
 */
export function DateDisplayShort({ date, operatorTimeZone, timeZone, className }: Omit<DateDisplayProps, 'format'>) {
    return <DateDisplay date={date} operatorTimeZone={operatorTimeZone} timeZone={timeZone} format="dd/MM/yy" className={className} />;
}

export function TimeDisplay({ date, operatorTimeZone, timeZone, className }: Omit<DateDisplayProps, 'format'>) {
    return <DateDisplay date={date} operatorTimeZone={operatorTimeZone} timeZone={timeZone} format="HH:mm" className={className} />;
}

export function DateTimeDisplay({ date, operatorTimeZone, timeZone, className }: Omit<DateDisplayProps, 'format'>) {
    return <DateDisplay date={date} operatorTimeZone={operatorTimeZone} timeZone={timeZone} format="dd/MM/yy HH:mm" className={className} />;
}

