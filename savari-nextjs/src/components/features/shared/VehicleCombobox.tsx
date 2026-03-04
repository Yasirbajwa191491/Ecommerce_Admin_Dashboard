"use client";

import { Check, ChevronsUpDown, Loader2, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { useDebounce } from "~/hooks/useDebounce";

interface VehicleItem {
    id: string;
    name: string;
}

interface VehicleComboboxProps {
    value: string;
    onChange: (value: string) => void;
    className?: string;
    type: "class" | "type";
    placeholder?: string;
    initialItems?: VehicleItem[];
    onAddNew?: () => void;
    fetchItems: () => Promise<VehicleItem[]>;
    searchItems: (term: string) => Promise<VehicleItem[]>;
}

export function VehicleCombobox({
    value,
    onChange,
    className,
    placeholder,
    type,
    initialItems = [],
    onAddNew,
    fetchItems,
    searchItems,
}: VehicleComboboxProps) {
    const [items, setItems] = useState<VehicleItem[]>(initialItems);
    const [filteredItems, setFilteredItems] = useState<VehicleItem[]>(initialItems);
    const [loading, setLoading] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);

    const debouncedSearchTerm = useDebounce(searchInput, 300);
    const comboboxRef = useRef<HTMLDivElement>(null);

    const selectedItem = items.find((i) => i.id === value);
    useEffect(() => {
        const ensureSelectedItemPresent = async () => {
            if (!value || items.some((i) => i.id === value)) return;

            try {
                const fetched = await fetchItems();
                const match = fetched.find((i) => i.id === value);
                if (match) {
                    setItems((prev) => mergeItems(prev, [match]));
                }
            } catch (error) {
            }
        };

        ensureSelectedItemPresent();
    }, [value, fetchItems, items]);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen) {
            loadItems();
        }
    }, [isOpen, debouncedSearchTerm]);

    const loadItems = async () => {
        setLoading(true);
        try {
            let newItems: VehicleItem[] = [];

            if (debouncedSearchTerm.trim() === "") {
                newItems = await fetchItems();
            } else {
                newItems = await searchItems(debouncedSearchTerm);
            }

            const merged = mergeItems(items, newItems);
            setItems(merged);
            setFilteredItems(newItems);
            setHasLoaded(true);
        } catch (err) {
        } finally {
            setLoading(false);
        }
    };

    const mergeItems = (existing: VehicleItem[], newItems: VehicleItem[]) => {
        const seen = new Set<string>();
        const merged: VehicleItem[] = [];

        for (const item of [...existing, ...newItems]) {
            if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
            }
        }

        return merged;
    };

    const displayItems = () => {
        if (selectedItem && !filteredItems.some((i) => i.id === selectedItem.id)) {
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
            >
                <span className={!selectedItem ? "text-muted-foreground" : ""}>
                    {selectedItem?.name || placeholder || `Select a vehicle ${type}`}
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
                                placeholder={`Search vehicle ${type}s...`}
                                className="w-full rounded border p-2 text-sm"
                                autoFocus
                            />
                            {loading && <Loader2 className="absolute top-3 left-2 h-4 w-4 animate-spin" />}
                        </div>
                    </div>

                    <div className="max-h-60 overflow-auto">
                        {displayItems().length > 0 ? (
                            displayItems().map((item) => (
                                <div
                                    key={item.id}
                                    className={`hover:bg-accent flex cursor-pointer items-center px-4 py-2 text-sm ${value === item.id ? "bg-accent" : ""
                                        }`}
                                    onClick={() => {
                                        onChange(item.id);
                                        setIsOpen(false);
                                    }}
                                >
                                    <span className="flex-grow">{item.name}</span>
                                    {value === item.id && <Check className="h-4 w-4" />}
                                    {!filteredItems.some((i) => i.id === item.id) && (
                                        <span className="text-muted-foreground ml-2 text-xs">(Not in current search)</span>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="text-muted-foreground px-4 py-2 text-sm">
                                {hasLoaded ? `No ${type}s found` : `Loading ${type}s...`}
                            </div>
                        )}
                    </div>

                    {onAddNew && (
                        <div className="border-t p-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-9 w-full cursor-pointer text-sm font-normal"
                                onClick={() => {
                                    onAddNew();
                                    setIsOpen(false);
                                }}
                            >
                                Add new {type.charAt(0).toUpperCase() + type.slice(1)}
                                <PlusIcon className="h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
