"use client"

import { Check, ChevronsUpDown } from "lucide-react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "~/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { cn } from "~/lib/utils"

const defaultTimezones = [
    { value: "Europe/London", label: "Europe/London (UTC+00:00)" },
    { value: "America/New_York", label: "America/New_York (UTC-05:00)" },
    { value: "America/Los_Angeles", label: "America/Los_Angeles (UTC-08:00)" },
    { value: "Australia/Sydney", label: "Australia/Sydney (UTC+11:00)" },
    { value: "Asia/Dubai", label: "Asia/Dubai (UTC+04:00)" },
]

interface TimezoneOption {
    name?: string // Backward compatibility for external timezone objects
    value?: string
    label?: string
    utcOffsetStr?: string // Backward compatibility
}

interface TimezoneSelectProps {
    value?: string
    onValueChange?: (value: string) => void
    onChange?: (value: string) => void // Backward compatibility
    options?: TimezoneOption[] // Backward compatibility
    disabled?: boolean // Backward compatibility
    placeholder?: string
    className?: string
}

export function TimezoneSelect({
    value,
    onValueChange,
    onChange, // Backward compatibility
    options, // Backward compatibility
    disabled, // Backward compatibility
    placeholder = "Select timezone...",
    className
}: TimezoneSelectProps) {
    const [open, setOpen] = useState(false)

    // Use provided options or default timezones
    const timezones = options ? options.map(tz => ({
        value: tz.name || tz.value || '',
        label: tz.label || (tz.name && tz.utcOffsetStr ? `${tz.name} (UTC${tz.utcOffsetStr})` : tz.name) || ''
    })) : defaultTimezones

    // Support both onValueChange and onChange
    const handleValueChange = onValueChange || onChange

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    disabled={disabled}
                    className={cn("w-full justify-between", className)}
                >
                    {value
                        ? timezones.find((tz) => tz.value === value)?.label
                        : placeholder
                    }
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-full p-0" align="start">
                <Command>
                    <CommandInput placeholder="Search timezones..." />
                    <CommandList>
                        <CommandEmpty>No timezone found.</CommandEmpty>
                        <CommandGroup>
                            {timezones.map((timezone) => (
                                <CommandItem
                                    key={timezone.value}
                                    value={timezone.value}
                                    onSelect={(currentValue) => {
                                        handleValueChange?.(currentValue === value ? "" : currentValue)
                                        setOpen(false)
                                    }}
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            value === timezone.value ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                    {timezone.label}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
} 