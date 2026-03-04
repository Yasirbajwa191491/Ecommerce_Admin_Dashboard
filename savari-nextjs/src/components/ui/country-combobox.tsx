"use client"

import { Check, ChevronsUpDown } from "lucide-react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "~/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { allowedCountryCodes } from "~/constants/geo"
import { cn } from "~/lib/utils"

const countries = [
    { code: "GB", name: "United Kingdom" },
    { code: "US", name: "United States" },
    { code: "AU", name: "Australia" },
    { code: "AE", name: "United Arab Emirates" },
].filter(country => allowedCountryCodes.includes(country.code))

interface CountryOption {
    value: string
    label: string
}

interface CountryComboboxProps {
    value?: string
    onValueChange?: (value: string) => void
    onChange?: (value: string) => void
    options?: CountryOption[]
    placeholder?: string
    className?: string
}

export function CountryCombobox({
    value,
    onValueChange,
    onChange,
    options,
    placeholder = "Select country...",
    className
}: CountryComboboxProps) {
    const [open, setOpen] = useState(false)

    const countryOptions = options || countries.map(country => ({
        value: country.code,
        label: country.name
    }))

    const handleValueChange = onValueChange || onChange

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className={cn("w-full justify-between", className)}
                >
                    {value
                        ? countryOptions.find((country) => country.value === value)?.label
                        : placeholder
                    }
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-full p-0">
                <Command>
                    <CommandInput placeholder="Search countries..." />
                    <CommandList>
                        <CommandEmpty>No country found.</CommandEmpty>
                        <CommandGroup>
                            {countryOptions.map((country) => (
                                <CommandItem
                                    key={country.value}
                                    value={country.value}
                                    onSelect={(currentValue) => {
                                        handleValueChange?.(currentValue === value ? "" : currentValue)
                                        setOpen(false)
                                    }}
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            value === country.value ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                    {country.label}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
} 