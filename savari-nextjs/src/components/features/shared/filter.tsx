"use client"

import { debounce } from "lodash"
import { useCallback, useEffect, useState } from "react"
import { Input } from "~/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { cn } from "~/lib/utils"

interface StatusTabsProps {
    value: string
    onValueChange: (value: string) => void
    onSearch?: (searchTerm: string) => void
    className?: string
    searchPlaceholder?: string
    additionalTabs?: Array<{
        value: string
        label: string
    }>
}

export function StatusTabs({ value, onValueChange, onSearch, className, searchPlaceholder = "Search", additionalTabs = [] }: StatusTabsProps) {
    const [searchValue, setSearchValue] = useState("")

    // Create debounced search function
    const debouncedSearch = useCallback(
        debounce((term: string) => {
            onSearch && onSearch(term)
        }, 300),
        [onSearch]
    )

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            debouncedSearch.cancel()
        }
    }, [debouncedSearch])

    // Handle input change
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const value = e.target.value
        setSearchValue(value) // Update input immediately for UI responsiveness
        debouncedSearch(value) // Debounced search call
    }

    return (
        <div className="flex items-center gap-4 my-4 justify-between">
            <Input
                placeholder={searchPlaceholder}
                className="max-w-sm"
                value={searchValue}
                onChange={handleInputChange}
            />

            <Tabs value={value} onValueChange={onValueChange} className={cn("w-auto", className)}>
                <TabsList>
                    <TabsTrigger className="cursor-pointer" value="active">
                        Active
                    </TabsTrigger>
                    <TabsTrigger className="cursor-pointer" value="inactive">
                        Inactive
                    </TabsTrigger>
                    {additionalTabs?.map((tab: { value: string, label: string }) => (
                        <TabsTrigger
                            key={tab.value}
                            className="cursor-pointer"
                            value={tab.value}
                        >
                            {tab.label}
                        </TabsTrigger>
                    ))}
                </TabsList>
            </Tabs>
        </div>
    )
}