"use client";

import {
    Check,
    ChevronsUpDown,
    Loader2,
    PlusIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { useDrivers } from "~/hooks/queries/use-drivers";
import { useDebounce } from "~/hooks/useDebounce";
import type { Driver } from "~/types/entities/drivers";

interface DriverComboBoxProps {
    value?: Driver | null;
    onChange: (driver: Driver | null) => void;
    movementId: number;
    className?: string;
    placeholder?: string;
    onAddNew?: () => void;
}

export function DriverComboBox({
    value,
    onChange,
    className,
    placeholder,
    onAddNew,
    movementId
}: DriverComboBoxProps) {
    const [searchInput, setSearchInput] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const comboboxRef = useRef<HTMLDivElement>(null);
    const debouncedSearch = useDebounce(searchInput, 300);

    const { data, isLoading, refetch } = useDrivers({
        search: debouncedSearch || undefined,
    });

    const drivers: Driver[] = data?.data || [];
    const selected = value;

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (
                comboboxRef.current &&
                !comboboxRef.current.contains(e.target as Node)
            ) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen) {
            refetch();
        }
    }, [isOpen, debouncedSearch, refetch]);

    return (
        <div className="relative w-full" ref={comboboxRef}>
            <button
                type="button"
                className={`bg-background flex w-full items-center text-[15px] justify-between rounded-md border p-[6px] text-left ${className}`}
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className={!selected ? "text-muted-foreground" : ""}>
                    {selected?.firstName
                        ? `${selected.firstName} ${selected.lastName ?? ""}`
                        : placeholder || "Select driver"}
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
                                placeholder="Search drivers..."
                                className="w-full rounded border p-2 text-sm"
                                autoFocus
                            />
                            {isLoading && (
                                <Loader2 className="absolute top-3 right-2 h-4 w-4 animate-spin" />
                            )}
                        </div>
                    </div>

                    <div className="max-h-60 overflow-auto">
                        {/* ✅ Unassign Driver Option */}
                        {selected && (
                            <div
                                className="hover:bg-accent cursor-pointer px-4 py-2 text-sm text-red-600 border-b"
                                onClick={() => {
                                    onChange(null);
                                    setIsOpen(false);
                                }}
                            >
                                Unassign Driver
                            </div>
                        )}

                        {drivers.length > 0 ? (
                            drivers.map((driver) => (
                                <div
                                    key={driver.id}
                                    className={`hover:bg-accent flex cursor-pointer items-center px-4 py-2 text-sm ${value?.id === driver.id ? "bg-accent" : ""
                                        }`}
                                    onClick={() => {
                                        onChange(driver);
                                        setIsOpen(false);
                                    }}
                                >
                                    <span className="flex-grow">
                                        {driver.firstName} {driver.lastName}
                                    </span>
                                    {value?.id === driver.id && <Check className="h-4 w-4" />}
                                </div>
                            ))
                        ) : (
                            <div className="text-muted-foreground px-4 py-2 text-sm">
                                {isLoading ? "Loading drivers..." : "No drivers found"}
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
                                Add new Driver
                                <PlusIcon className="ml-2 h-4 w-4" />
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}