"use client";

import { Check, ChevronsUpDown, Loader2, PlusIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import { useVehicles } from "~/hooks/queries/use-vehicles";
import { useDebounce } from "~/hooks/useDebounce";
import type { Vehicle } from "~/types/entities/vehicles";

interface VehicleComboBoxProps {
  value?: Vehicle | null;
  onChange: (vehicle: Vehicle | null) => void;
  movementId: number;
  className?: string;
  placeholder?: string;
  onAddNew?: () => void;
}

export function VehicleComboBox({
  value,
  onChange,
  className,
  placeholder,
  onAddNew,
  movementId
}: VehicleComboBoxProps) {
  const [searchInput, setSearchInput] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const comboboxRef = useRef<HTMLDivElement>(null);
  const debouncedSearch = useDebounce(searchInput, 300);

  const { data, isLoading, refetch } = useVehicles({
    search: debouncedSearch || undefined,
  });

  const vehicles: Vehicle[] = data?.data || [];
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
        className={`bg-background flex w-full items-center justify-between rounded-md border p-[6px] text-left text-[15px] ${className}`}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className={!selected ? "text-muted-foreground" : ""}>
          {selected?.registrationNumber
            ? `${selected.registrationNumber} (${selected.nickname || "No name"})`
            : placeholder || "Select vehicle"}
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
                placeholder="Search vehicles..."
                className="w-full rounded border p-2 text-sm"
                autoFocus
              />
              {isLoading && (
                <Loader2 className="absolute top-3 right-2 h-4 w-4 animate-spin" />
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-auto">
            {/* Shows Unassign Vehicle option if a value is selected */}
            {selected && (
              <div
                className="hover:bg-accent cursor-pointer px-4 py-2 text-sm text-red-600 border-b"
                onClick={() => {
                  onChange(null);
                  setIsOpen(false);
                }}
              >
                Unassign Vehicle
              </div>
            )}

            {vehicles.length > 0 ? (
              vehicles.map((vehicle) => (
                <div
                  key={vehicle.id}
                  className={`hover:bg-accent flex cursor-pointer items-center px-4 py-2 text-sm ${value?.id === vehicle.id ? "bg-accent" : ""
                    }`}
                  onClick={() => {
                    onChange(vehicle);
                    setIsOpen(false);
                  }}
                >
                  <div className="flex-grow">
                    <div className="flex items-center gap-2">
                      <span>
                        {vehicle.registrationNumber}{" "}
                        {vehicle.nickname && `(${vehicle.nickname})`}
                      </span>
                      {vehicle.className && (
                        <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs font-medium">
                          {vehicle.className}
                        </span>
                      )}
                    </div>
                    {vehicle.passengerCapacity && (
                      <div className="text-xs text-gray-500 mt-0.5">
                        Capacity: {vehicle.passengerCapacity} passengers
                      </div>
                    )}
                  </div>
                  {value?.id === vehicle.id && <Check className="h-4 w-4" />}
                </div>
              ))
            ) : (
              <div className="text-muted-foreground px-4 py-2 text-sm">
                {isLoading ? "Loading vehicles..." : "No vehicles found"}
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
                Add new Vehicle
                <PlusIcon className="ml-2 h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}