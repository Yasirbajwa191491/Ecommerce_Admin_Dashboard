"use client"

import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select"


interface SelectOption {
    label: string
    value: string
}

interface SelectButtonProps {
    label?: string
    placeholder?: string
    options: SelectOption[]
    onChange?: (value: string) => void
    value?: string
    className?: string
}

export function SelectButton({
    label = "Select",
    placeholder = "Select an option",
    options,
    onChange,
    value,
    className = "w-[100px]"
}: SelectButtonProps) {
    return (
        <Select onValueChange={onChange} value={value}>
            <SelectTrigger className={className}>
                <SelectValue placeholder={placeholder} />
            </SelectTrigger>
            <SelectContent>
                <SelectGroup>
                    <SelectLabel>{label}</SelectLabel>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectGroup>
            </SelectContent>
        </Select>
    )
}
