import { ChevronDownIcon } from "lucide-react";
import { DateTime } from "luxon";
import { useMemo, useState } from "react";
import { cn } from "~/lib/utils";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Input } from "./input";
import { Label } from "./label";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

interface DateTimePickerProps {
    value: Date | string | null;
    onChange: (date: Date | null) => void;
    operatorTimeZone?: string; // New prop name
    timeZone?: string; // Legacy prop for backward compatibility
    mode?: "datetime" | "date" | "time";
    label?: string;
    required?: boolean;
    disabled?: boolean;
    className?: string;
    "aria-invalid"?: boolean;
}

/**
 * Improved DateTimePicker component with simplified logic
 * 
 * Key improvements:
 * - Simplified timezone conversion
 * - Consistent Date object handling
 * - Better separation of concerns
 * - More predictable behavior
 * - Backward compatibility with existing props
 */
export function DateTimePicker({
    value,
    onChange,
    operatorTimeZone,
    timeZone, // Legacy prop
    mode = "datetime",
    label,
    required,
    disabled,
    className,
    "aria-invalid": ariaInvalid,
}: DateTimePickerProps) {
    const [popoverOpen, setPopoverOpen] = useState(false);

    // Use operatorTimeZone if provided, fallback to timeZone for backward compatibility
    const timezone = operatorTimeZone || timeZone || "UTC";

    // Convert UTC value to operator timezone for display
    const displayDateTime = useMemo(() => {
        if (!value) return null;

        let utcDateTime: DateTime;
        if (typeof value === "string") {
            utcDateTime = DateTime.fromISO(value, { zone: "utc" });
        } else {
            utcDateTime = DateTime.fromJSDate(value, { zone: "utc" });
        }

        if (!utcDateTime.isValid) return null;

        // Convert to operator timezone for display
        const localDateTime = utcDateTime.setZone(timezone);

        // Ensure we're working with the correct date in the operator timezone
        return localDateTime;
    }, [value, timezone]);

    // Helper function to safely extract date components from calendar selection
    const extractDateComponents = (calendarDate: Date) => {
        // Calendar returns a Date in local timezone, but we only want the date components
        // Use local date methods to get the components as intended by the user
        return {
            year: calendarDate.getFullYear(),
            month: calendarDate.getMonth() + 1, // Luxon uses 1-based months
            day: calendarDate.getDate()
        };
    };

    // Helper function to create UTC date from operator timezone input
    const createUtcDate = (baseDateTimeOrDate: DateTime | Date, time?: string) => {
        let year: number, month: number, day: number;

        // Extract date components preserving timezone information
        if (baseDateTimeOrDate instanceof DateTime) {
            // Use Luxon's timezone-aware properties directly
            year = baseDateTimeOrDate.year;
            month = baseDateTimeOrDate.month;
            day = baseDateTimeOrDate.day;
        } else {
            // For calendar selections, extract components safely
            const components = extractDateComponents(baseDateTimeOrDate);
            year = components.year;
            month = components.month;
            day = components.day;
        }

        let hours = 12; // Default to noon to avoid date shifting
        let minutes = 0;

        if (time) {
            const timeParts = time.split(':').map(Number);
            if (timeParts.length === 2 && !isNaN(timeParts[0]!) && !isNaN(timeParts[1]!)) {
                hours = timeParts[0]!;
                minutes = timeParts[1]!;
            }
        }

        // Create the date directly in the operator timezone
        const localDateTime = DateTime.fromObject(
            { year, month, day, hour: hours, minute: minutes },
            { zone: timezone }
        );

        // Validate the date is valid
        if (!localDateTime.isValid) {
            return null;
        }

        // Convert to UTC for storage
        return localDateTime.toUTC().toJSDate();
    };

    // Handle date selection
    const handleDateSelect = (selectedDate: Date | undefined) => {
        if (!selectedDate) return;

        if (mode === "date") {
            // Default to 00:00 AM (midnight) for date-only mode
            const utcDate = createUtcDate(selectedDate, "00:00");
            if (utcDate) {
                onChange(utcDate);
            } else {
                onChange(null); // Explicitly handle null case
            }
        } else if (mode === "datetime") {
            let currentTime = "12:00"; // Default to noon
            if (displayDateTime) {
                // Preserve existing time if there's already a selected datetime
                currentTime = displayDateTime.toFormat("HH:mm");
            }

            const utcDate = createUtcDate(selectedDate, currentTime);
            if (utcDate) {
                onChange(utcDate);
            } else {
                onChange(null); // Explicitly handle null case
            }
        }

        setPopoverOpen(false);
    };



    // Format display values - use Luxon for consistent timezone handling
    // Create Date in UTC to avoid browser timezone interpretation issues
    const displayDate = displayDateTime ? new Date(Date.UTC(displayDateTime.year, displayDateTime.month - 1, displayDateTime.day)) : undefined;
    // Use Luxon's formatting to ensure consistent date display in operator timezone
    const displayDateString = displayDateTime?.toFormat("dd/MM/yyyy") || "Select date";



    return (
        <div className={cn("flex flex-col gap-2", className)}>
            {label && (
                <Label>
                    {label}
                    {required && <span className="text-red-500 ml-1">*</span>}
                </Label>
            )}

            {/* Date Picker */}
            {(mode === "datetime" || mode === "date") && (
                <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            className={cn(
                                "w-40 justify-between font-normal",
                                !displayDate && "text-muted-foreground",
                                ariaInvalid && "border-destructive ring-destructive/20 ring-[3px]"
                            )}
                            disabled={disabled}
                            aria-invalid={ariaInvalid}
                        >
                            {displayDateString}
                            <ChevronDownIcon className="h-4 w-4" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent
                        className="w-auto overflow-hidden p-0"
                        align="start"
                        onClick={e => e.stopPropagation()}
                    >
                        <Calendar
                            mode="single"
                            selected={displayDate}
                            onSelect={handleDateSelect}
                            captionLayout="dropdown"
                            disabled={disabled}
                            startMonth={new Date(1900, 0)}
                            endMonth={new Date(2100, 11)}
                        />
                    </PopoverContent>
                </Popover>
            )}

            {/* Custom 24-Hour Time Picker - No External Libraries */}
            {(mode === "datetime" || mode === "time") && (
                <div className="flex items-center gap-1">
                    {/* Hour Input */}
                    <Input
                        type="number"
                        min="0"
                        max="23"
                        value={displayDateTime?.hour?.toString().padStart(2, '0') || ""}
                        onChange={(e) => {
                            const hour = parseInt(e.target.value) || 0;
                            const clampedHour = Math.min(23, Math.max(0, hour));
                            const currentMinute = displayDateTime?.minute || 0;
                            const timeValue = `${clampedHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;

                            if (mode === "time") {
                                const today = DateTime.now().setZone(timezone);
                                const utcDate = createUtcDate(today, timeValue);
                                if (utcDate) onChange(utcDate);
                            } else if (mode === "datetime" && displayDateTime) {
                                const utcDate = createUtcDate(displayDateTime, timeValue);
                                if (utcDate) onChange(utcDate);
                            }
                        }}
                        disabled={disabled}
                        aria-invalid={ariaInvalid}
                        className={cn(
                            "w-14 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                            ariaInvalid && "border-destructive ring-destructive/20 ring-[3px]"
                        )}
                        placeholder="--"
                    />

                    <span className="text-muted-foreground font-medium">:</span>

                    {/* Minute Input */}
                    <Input
                        type="number"
                        min="0"
                        max="59"
                        step="1"
                        value={displayDateTime?.minute?.toString().padStart(2, '0') || ""}
                        onChange={(e) => {
                            const minute = parseInt(e.target.value) || 0;
                            const clampedMinute = Math.min(59, Math.max(0, minute));
                            const currentHour = displayDateTime?.hour || 12;
                            const timeValue = `${currentHour.toString().padStart(2, '0')}:${clampedMinute.toString().padStart(2, '0')}`;

                            if (mode === "time") {
                                const today = DateTime.now().setZone(timezone);
                                const utcDate = createUtcDate(today, timeValue);
                                if (utcDate) onChange(utcDate);
                            } else if (mode === "datetime" && displayDateTime) {
                                const utcDate = createUtcDate(displayDateTime, timeValue);
                                if (utcDate) onChange(utcDate);
                            }
                        }}
                        disabled={disabled}
                        aria-invalid={ariaInvalid}
                        className={cn(
                            "w-14 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none",
                            ariaInvalid && "border-destructive ring-destructive/20 ring-[3px]"
                        )}
                        placeholder="--"
                    />

                    <span className="text-xs text-muted-foreground ml-1">24h</span>
                </div>
            )}
        </div>
    );
}

/**
 * Specialized components for common use cases
 */
export function DatePicker({ value, onChange, operatorTimeZone, timeZone, ...props }: Omit<DateTimePickerProps, 'mode'>) {
    return (
        <DateTimePicker
            value={value}
            onChange={onChange}
            operatorTimeZone={operatorTimeZone}
            timeZone={timeZone}
            mode="date"
            {...props}
        />
    );
}

export function TimePicker({ value, onChange, operatorTimeZone, timeZone, ...props }: Omit<DateTimePickerProps, 'mode'>) {
    return (
        <DateTimePicker
            value={value}
            onChange={onChange}
            operatorTimeZone={operatorTimeZone}
            timeZone={timeZone}
            mode="time"
            {...props}
        />
    );
} 