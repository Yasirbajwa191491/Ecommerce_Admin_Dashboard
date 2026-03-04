"use client";

import { Check, ChevronsUpDown, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDebounce } from "~/hooks/useDebounce";

interface SelectItem {
    id: string;
    name: string;
}

interface SearchableSelectProps {
    value: string;
    onChange: (value: string) => void;
    className?: string;
    placeholder?: string;
    items: SelectItem[];
    isLoading?: boolean;
    searchPlaceholder?: string;
}

export function SearchableSelect({
    value,
    onChange,
    className = "",
    placeholder = "Select an item",
    items,
    isLoading = false,
    searchPlaceholder = "Search items..."
}: SearchableSelectProps) {
    const [filteredItems, setFilteredItems] = useState<SelectItem[]>(items);
    const [searchInput, setSearchInput] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const comboboxRef = useRef<HTMLDivElement>(null);

    const debouncedSearchTerm = useDebounce(searchInput, 300);
    const selectedItem = items.find((item) => item.id === value);

    // Filter items based on search input
    useEffect(() => {
        if (debouncedSearchTerm.trim() === "") {
            setFilteredItems(items);
        } else {
            const filtered = items.filter((item) =>
                item.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
            );
            setFilteredItems(filtered);
        }
    }, [debouncedSearchTerm, items]);

    // Handle click outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const displayItems = () => {
        if (selectedItem && !filteredItems.some((item) => item.id === selectedItem.id)) {
            return [selectedItem, ...filteredItems];
        }
        return filteredItems;
    };

    return (
        <div className="relative w-full" ref={comboboxRef}>
            <button
                type="button"
                className={`bg-background flex w-full items-center text-[15px] justify-between rounded-md border p-[6px] text-left ${className}`}
                onClick={() => setIsOpen(!isOpen)}
                disabled={isLoading}
            >
                <span className={!selectedItem ? "text-muted-foreground" : ""}>
                    {isLoading ? "Loading..." : selectedItem?.name || placeholder}
                </span>
                <ChevronsUpDown className="h-4 w-4 opacity-50" />
            </button>

            {isOpen && (
                <div className="bg-popover animate-in fade-in-0 zoom-in-95 absolute z-10 mt-1 w-full rounded-md border shadow-lg">
                    <div className="border-b p-2">
                        <div className="relative">
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder={searchPlaceholder}
                                className="w-full rounded border p-2 text-sm"
                                autoFocus
                            />
                            {isLoading && <Loader2 className="absolute top-3 right-2 h-4 w-4 animate-spin" />}
                        </div>
                    </div>

                    <div className="max-h-60 overflow-auto">
                        {displayItems().length > 0 ? (
                            displayItems().map((item) => (
                                <div
                                    key={item.id}
                                    className={`hover:bg-accent flex cursor-pointer items-center px-4 py-2 text-sm ${
                                        value === item.id ? "bg-accent" : ""
                                    }`}
                                    onClick={() => {
                                        onChange(item.id);
                                        setIsOpen(false);
                                        setSearchInput("");
                                    }}
                                >
                                    <span className="flex-grow">{item.name}</span>
                                    {value === item.id && <Check className="h-4 w-4" />}
                                    {!filteredItems.some((i) => i.id === item.id) && (
                                        <span className="text-muted-foreground ml-2 text-xs">(Selected)</span>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="text-muted-foreground px-4 py-2 text-sm">
                                {isLoading ? "Loading..." : "No items found"}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
} 