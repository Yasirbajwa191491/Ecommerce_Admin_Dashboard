"use client"

import { Check, ChevronsUpDown, Loader2 } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Button } from "~/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover"
import { useNominalCodes } from "~/hooks/queries/use-nominal-codes"
import { useDebounce } from "~/hooks/useDebounce"

// Define the NominalCode type


interface NominalCode {
    id: string
    title: string
    primary: string
    nominalNumber: number
    vat: string
    createdAt: Date | null
    updatedAt: Date | null
    createdBy: string | null
}

interface NominalCodeComboboxProps {
    value?: string
    onChange: (value: string) => void
    className?: string
    onAddNewNominalCode?: () => void
    placeholder?: string
    initialNominalCodes?: NominalCode[]
}

export function NominalCodeCombobox({
    value,
    onChange,
    className = "",
    onAddNewNominalCode,
    placeholder = "Select a nominal code",
    initialNominalCodes = [],
}: NominalCodeComboboxProps) {
    const { data: fetchedNominalCodes, isLoading } = useNominalCodes()
    const [allNominalCodes, setAllNominalCodes] = useState<NominalCode[]>(initialNominalCodes)
    const [filteredNominalCodes, setFilteredNominalCodes] = useState<NominalCode[]>(initialNominalCodes)
    const [searchInput, setSearchInput] = useState("")
    const [isOpen, setIsOpen] = useState(false)
    const debouncedSearchTerm = useDebounce(searchInput, 300)
    const buttonRef = useRef<HTMLButtonElement>(null)

    const selectedNominalCode = useMemo(
        () => allNominalCodes.find((code) => code.id === value),
        [allNominalCodes, value]
    )

    // Log selected nominal code whenever it changes
    useEffect(() => {
        if (selectedNominalCode) {
        }
    }, [selectedNominalCode])

    // Update nominal codes when fetched data changes
    useEffect(() => {
        if (fetchedNominalCodes && fetchedNominalCodes.length > 0) {
            setAllNominalCodes(fetchedNominalCodes)
            setFilteredNominalCodes(fetchedNominalCodes)
        }
    }, [fetchedNominalCodes])

    // Filter nominal codes based on search term
    useEffect(() => {
        if (!debouncedSearchTerm.trim()) {
            setFilteredNominalCodes(allNominalCodes)
            return
        }

        const searchTermLower = debouncedSearchTerm.toLowerCase()
        const filtered = allNominalCodes.filter(
            (code) =>
                code.title.toLowerCase().includes(searchTermLower) ||
                code.nominalNumber.toString().includes(searchTermLower)
        )
        setFilteredNominalCodes(filtered)
    }, [debouncedSearchTerm, allNominalCodes])

    // Display nominal codes with selected one at the top if not in filtered list
    const displayNominalCodes = useMemo(() => {
        if (selectedNominalCode && !filteredNominalCodes.some((code) => code.id === selectedNominalCode.id)) {
            return [selectedNominalCode, ...filteredNominalCodes]
        }
        return filteredNominalCodes
    }, [filteredNominalCodes, selectedNominalCode])

    const getNominalCodeDisplayText = (code: NominalCode) => {
        return `${code.nominalNumber} - ${code.title}`
    }

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <button
                    ref={buttonRef}
                    type="button"
                    className={`bg-background flex w-full items-center justify-between rounded-md border p-2 text-left ${className} ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                    disabled={isLoading}
                >
                    {isLoading ? (
                        <span className="flex items-center">
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Loading nominal codes...
                        </span>
                    ) : (
                        <>
                            <span className={!selectedNominalCode ? "text-muted-foreground" : ""}>
                                {selectedNominalCode ? getNominalCodeDisplayText(selectedNominalCode) : placeholder}
                            </span>
                            <ChevronsUpDown className="h-4 w-4 opacity-50" />
                        </>
                    )}
                </button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-[var(--radix-popover-trigger-width)] max-h-[300px]" align="start">
                <div className="border-b p-2">
                    <div className="relative">
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search nominal codes..."
                            className="w-full rounded border p-2 pl-2 text-sm"
                            autoFocus
                        />
                    </div>
                </div>

                <div className="max-h-60 overflow-auto">
                    {displayNominalCodes.length === 0 ? (
                        <div className="p-2 text-center text-sm text-muted-foreground">
                            No nominal codes found
                        </div>
                    ) : (
                        <div className="py-1">
                            {displayNominalCodes.map((code) => (
                                <div
                                    key={code.id}
                                    className={`flex cursor-pointer items-center justify-between px-2 py-1.5 hover:bg-accent ${value === code.id ? "bg-accent" : ""}`}
                                    onClick={() => {
                                        onChange(code.id)
                                        setIsOpen(false)
                                    }}
                                >
                                    <div className="flex items-center">
                                        <span className="font-medium">{code.nominalNumber}</span>
                                        <span className="ml-2">{code.title}</span>
                                        {code.primary === "Yes" && (
                                            <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-xs text-blue-800">
                                                Primary
                                            </span>
                                        )}
                                    </div>
                                    {value === code.id && <Check className="h-4 w-4" />}
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {onAddNewNominalCode && (
                    <div className="border-t p-2">
                        <Button
                            variant="outline"
                            className="w-full justify-center text-sm"
                            onClick={() => {
                                onAddNewNominalCode()
                                setIsOpen(false)
                            }}
                        >
                            + Add New Nominal Code
                        </Button>
                    </div>
                )}
            </PopoverContent>
        </Popover>
    )
}
