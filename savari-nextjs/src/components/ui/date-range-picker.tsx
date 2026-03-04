"use client";

import { ChevronDownIcon } from "lucide-react";
import { DateTime } from "luxon";
import * as React from "react";
import { type DateRange } from "react-day-picker";

import { cn } from "~/lib/utils";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Label } from "./label";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

interface DateRangePickerProps {
  value: { from: Date | string; to?: Date | string } | null
  onChange: (range: { from: Date; to?: Date } | null) => void
  operatorTimeZone?: string
  timeZone?: string // Legacy fallback
  label?: string
  required?: boolean
  disabled?: boolean
  className?: string
  "aria-invalid"?: boolean
}

export function DateRangePicker({
  value,
  onChange,
  operatorTimeZone,
  timeZone,
  label,
  required,
  disabled,
  className,
  "aria-invalid": ariaInvalid,
}: DateRangePickerProps) {
  const [popoverOpen, setPopoverOpen] = React.useState(false)

  const timezone = operatorTimeZone || timeZone || "UTC"

  const parseToDateTime = (val: Date | string | null | undefined) => {
    if (!val) return null
    return typeof val === "string"
      ? DateTime.fromISO(val, { zone: "utc" }).setZone(timezone)
      : DateTime.fromJSDate(val, { zone: "utc" }).setZone(timezone)
  }
  const displayFrom = parseToDateTime(value?.from || null);
  const displayTo = parseToDateTime(value?.to || null);

  const displayRangeText = displayFrom
    ? `${displayFrom.toFormat("dd/MM/yyyy")} - ${displayTo ? displayTo.toFormat("dd/MM/yyyy") : "..."
    }`
    : "Select date range";

  const handleSelect = (range: DateRange | undefined) => {
    if (!range?.from) {
      onChange(null)
      return
    }

    const from = DateTime.fromJSDate(range.from, { zone: timezone }).toUTC().toJSDate()
    const to = range.to
      ? DateTime.fromJSDate(range.to, { zone: timezone }).toUTC().toJSDate()
      : undefined

    onChange({ from, to })

    // ✅ Close popover only when both dates are selected
    // if (range.from && range.to) {
    //   setPopoverOpen(false)
    // }
  }



  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {label && (
        <Label>
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </Label>
      )}

      <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "w-full justify-between font-normal text-left",
              !displayFrom && "text-muted-foreground",
              ariaInvalid && "border-destructive ring-destructive/20 ring-[3px]"
            )}
            disabled={disabled}
            aria-invalid={ariaInvalid}
          >
            {displayRangeText}
            <ChevronDownIcon className="ml-2 h-4 w-4 shrink-0" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-auto p-0"
          align="start"
          onClick={(e) => e.stopPropagation()}
        >
          <Calendar
            mode="range"
            selected={{
              from: displayFrom?.toJSDate(),
              to: displayTo?.toJSDate(),
            }}
            captionLayout="dropdown"
            onSelect={handleSelect}
            defaultMonth={displayFrom?.toJSDate()}
            numberOfMonths={2}
            disabled={disabled}
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}
