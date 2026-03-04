import { Check, ChevronsUpDown, Loader2, PlusIcon, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { useDebounce } from "~/hooks/useDebounce";
import { getPaginatedBusinesses } from "~/server/business";
import type { Business } from "~/types/business";

interface Props {
    value: string;
    onChange: (value: string) => void;
    className?: string;
    businesses?: Business[];
    onAddNewBusiness?: () => void;
    status?: boolean;
    placeholder?: string;
    initialBusinesses?: Business[];
}

export function BusinessCombobox({
    value,
    onChange,
    className,
    onAddNewBusiness,
    status = true,
    placeholder = "Select a business",
    initialBusinesses = [],
}: Props) {
    const [allBusinesses, setAllBusinesses] =
        useState<Business[]>(initialBusinesses);
    const [filteredBusinesses, setFilteredBusinesses] =
        useState<Business[]>(initialBusinesses);
    const [loading, setLoading] = useState(false);
    const [searchInput, setSearchInput] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const debouncedSearchTerm = useDebounce(searchInput, 300);
    const comboboxRef = useRef<HTMLDivElement>(null);

    const selectedBusiness = allBusinesses.find((b) => b.id === value);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                comboboxRef.current &&
                !comboboxRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen) {
            loadBusinesses();
        }
    }, [isOpen, debouncedSearchTerm]);

    const loadBusinesses = async () => {
        setLoading(true);
        try {
            let newBusinesses: Business[] = [];

            const result = await getPaginatedBusinesses({
                search: debouncedSearchTerm.trim() || undefined,
                status: status, // Pass boolean directly
                limit: 50,
            });

            newBusinesses = result?.data || [];

            const mergedBusinesses = mergeBusinesses(allBusinesses, newBusinesses);

            setAllBusinesses(mergedBusinesses);
            setFilteredBusinesses(newBusinesses);
            setHasLoaded(true);
        } catch (error) {
        } finally {
            setLoading(false);
        }
    };

    const mergeBusinesses = (existing: Business[], newItems: Business[]) => {
        const merged = [...existing];
        newItems.forEach((newItem) => {
            if (!merged.some((b) => b.id === newItem.id)) {
                merged.push(newItem);
            }
        });
        return merged;
    };

    const displayBusinesses = () => {
        if (
            selectedBusiness &&
            !filteredBusinesses.some((b) => b.id === selectedBusiness.id)
        ) {
            return [selectedBusiness, ...filteredBusinesses];
        }
        return filteredBusinesses;
    };

    return (
        <div className="relative w-full" ref={comboboxRef}>
            <button
                type="button"
                className={`bg-background flex w-full items-center justify-between rounded-md border p-2 text-left ${className}`}
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className={!selectedBusiness ? "text-muted-foreground" : ""}>
                    {selectedBusiness?.name || "No business assigned"}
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
                                placeholder="Search businesses..."
                                className="w-full rounded border p-2 pl-8 text-sm"
                                autoFocus
                            />
                            {loading && (
                                <Loader2 className="absolute top-3 left-2 h-4 w-4 animate-spin" />
                            )}
                        </div>
                    </div>

                    <div className="max-h-60 overflow-auto">
                        {/* Unassign option - only show if there's a selected business */}
                        {selectedBusiness && (
                            <div
                                className="hover:bg-accent/50 flex cursor-pointer items-center px-4 py-2 text-sm border-b border-border"
                                onClick={() => {
                                    onChange("");
                                    setIsOpen(false);
                                }}
                            >
                                <X className="mr-2 h-4 w-4 text-muted-foreground" />
                                <span className="flex-grow text-muted-foreground">Unassign business</span>
                            </div>
                        )}

                        {displayBusinesses().length > 0 ? (
                            displayBusinesses().map((business) => (
                                <div
                                    key={business.id}
                                    className={`hover:bg-accent flex cursor-pointer items-center px-4 py-2 text-sm ${value === business.id ? "bg-accent" : ""
                                        }`}
                                    onClick={() => {
                                        onChange(business.id);
                                        setIsOpen(false);
                                    }}
                                >
                                    <span className="flex-grow">{business.name}</span>
                                    {value === business.id && <Check className="h-4 w-4" />}
                                    {!filteredBusinesses.some((b) => b.id === business.id) && (
                                        <span className="text-muted-foreground ml-2 text-xs">
                                            (Not in current search)
                                        </span>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="text-muted-foreground px-4 py-2 text-sm">
                                {hasLoaded ? "No businesses found" : "Loading businesses..."}
                            </div>
                        )}
                    </div>

                    {onAddNewBusiness && (
                        <div className="border-t p-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-9 w-full cursor-pointer text-sm font-normal"
                                onClick={() => {
                                    onAddNewBusiness();
                                    setIsOpen(false);
                                }}
                            >
                                Add New Business
                                <PlusIcon className="mr-2 h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
