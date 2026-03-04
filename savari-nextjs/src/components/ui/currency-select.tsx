"use client"

import { Check, ChevronsUpDown } from "lucide-react"
import { useState } from "react"
import { Button } from "~/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "~/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { currencyFlags, currencySymbols } from "~/constants/geo"
import { cn } from "~/lib/utils"

const defaultCurrencies = Object.entries(currencySymbols).map(([code, symbol]) => ({
    code,
    symbol,
    flag: currencyFlags[code as keyof typeof currencyFlags],
    label: `${code} (${symbol})`
}))

interface CurrencySelectProps {
    value?: string
    onValueChange?: (value: string) => void
    onChange?: (value: string) => void // Backward compatibility
    options?: string[] // Backward compatibility
    symbols?: Record<string, string> // Backward compatibility
    flags?: Record<string, string> // Backward compatibility
    disabled?: boolean // Backward compatibility
    placeholder?: string
    className?: string
}

export function CurrencySelect({
    value,
    onValueChange,
    onChange, // Backward compatibility
    options, // Backward compatibility
    symbols, // Backward compatibility
    flags, // Backward compatibility
    disabled, // Backward compatibility
    placeholder = "Select currency...",
    className
}: CurrencySelectProps) {
    const [open, setOpen] = useState(false)

    // Use provided options or default currencies
    const currencies = options ? options.map(code => ({
        code,
        symbol: symbols?.[code] || currencySymbols[code as keyof typeof currencySymbols] || '',
        flag: flags?.[code] || currencyFlags[code as keyof typeof currencyFlags] || '',
        label: `${code} ${symbols?.[code] ? `(${symbols[code]})` : ''}`
    })) : defaultCurrencies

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
                    {value ? (
                        <div className="flex items-center gap-2">
                            <span>{currencies.find(currency => currency.code === value)?.flag}</span>
                            <span>{currencies.find(currency => currency.code === value)?.label}</span>
                        </div>
                    ) : (
                        placeholder
                    )}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-full p-0">
                <Command>
                    <CommandInput placeholder="Search currencies..." />
                    <CommandList>
                        <CommandEmpty>No currency found.</CommandEmpty>
                        <CommandGroup>
                            {currencies.map((currency) => (
                                <CommandItem
                                    key={currency.code}
                                    value={currency.code}
                                    onSelect={(currentValue) => {
                                        handleValueChange?.(currentValue === value ? "" : currentValue)
                                        setOpen(false)
                                    }}
                                >
                                    <div className="flex items-center gap-2">
                                        <Check
                                            className={cn(
                                                "h-4 w-4",
                                                value === currency.code ? "opacity-100" : "opacity-0"
                                            )}
                                        />
                                        <span>{currency.flag}</span>
                                        <span>{currency.label}</span>
                                    </div>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
} 