import { debounce } from "lodash";
import { Check, ChevronsUpDown, Loader2, PlusIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "~/components/ui/button";
import type { Customer } from "~/lib/types/customer";
import { getPaginatedCustomers } from "~/server/customers";

interface Props {
    value: string;
    onChange: (value: string) => void;
    className?: string;
    onAddNewCustomer?: (email?: string) => void;
    status?: boolean;
    placeholder?: string;
    initialCustomers?: Customer[];
    isLoading?: boolean;
    error?: Error | null;
    onSearch?: (searchTerm: string) => void;
    newlyCreatedCustomerId?: string;
}

export function CustomerCombobox({
    value,
    onChange,
    className,
    onAddNewCustomer,
    status = true,
    placeholder = "Select a customer",
    initialCustomers = [],
    isLoading = false,
    error = null,
    newlyCreatedCustomerId,
    onSearch,
}: Props) {
    const [allCustomers, setAllCustomers] = useState<Customer[]>(initialCustomers);
    const [filteredCustomers, setFilteredCustomers] = useState<Customer[]>(initialCustomers);
    const [searchInput, setSearchInput] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const [localLoading, setLocalLoading] = useState(false);
    const [hasInitialized, setHasInitialized] = useState(false);
    const comboboxRef = useRef<HTMLDivElement>(null);

    const allCustomersRef = useRef<Customer[]>(initialCustomers);
    useEffect(() => {
        allCustomersRef.current = allCustomers;
    }, [allCustomers]);


    const performLocalSearch = useCallback(async (searchTerm: string) => {
        setLocalLoading(true);
        try {
            const result = await getPaginatedCustomers({
                search: searchTerm.trim() || undefined,
                status: status,
                limit: 50,
            });
            const newCustomers = result?.data || [];
            setFilteredCustomers(newCustomers);
            setAllCustomers(prev => mergeCustomers(prev, newCustomers));
            return newCustomers;
        } catch (error) {
            return [];
        } finally {
            setLocalLoading(false);
            setHasInitialized(true);
        }
    }, [status]);


    const handleNewCustomer = useCallback(async () => {
        if (!newlyCreatedCustomerId) return;

        const currentCustomers = allCustomersRef.current;
        const existingCustomer = currentCustomers.find(
            (c) => c.id === newlyCreatedCustomerId
        );
        if (existingCustomer) {
            onChange(newlyCreatedCustomerId);
            return;
        }

        try {
            setLocalLoading(true);
            const result = await getPaginatedCustomers({
                search: "",
                status: status,
                limit: 50,
            });
            const newCustomers = result?.data || [];

            const updatedCustomers = mergeCustomers(currentCustomers, newCustomers);
            setAllCustomers(updatedCustomers);
            setFilteredCustomers(newCustomers);

            const updatedCustomer = updatedCustomers.find(
                (c) => c.id === newlyCreatedCustomerId
            );

            if (updatedCustomer) {
                onChange(newlyCreatedCustomerId);
            }
        } catch (error) {
        } finally {
            setLocalLoading(false);
        }
    }, [newlyCreatedCustomerId, onChange, status]);

    useEffect(() => {
        if (newlyCreatedCustomerId) {
            handleNewCustomer();
        }
    }, [newlyCreatedCustomerId, handleNewCustomer]);

    const debouncedSearch = useMemo(() =>
        debounce((searchTerm: string) => {
            if (onSearch) {
                onSearch(searchTerm);
            } else {
                performLocalSearch(searchTerm);
            }
        }, 300),
        [onSearch, performLocalSearch]
    );

    const selectedCustomer = useMemo(
        () => allCustomers.find((c) => c.id === value),
        [allCustomers, value]
    );

    useEffect(() => {
        return () => {
            debouncedSearch.cancel();
        };
    }, [debouncedSearch]);

    useEffect(() => {
        if (!hasInitialized && initialCustomers.length > 0) {
            setAllCustomers(initialCustomers);
            setFilteredCustomers(initialCustomers);
            setHasInitialized(true);
        }
    }, [initialCustomers, hasInitialized]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen) {
            // Only search if there's input or we haven't initialized with initialCustomers
            if (searchInput || !hasInitialized) {
                debouncedSearch(searchInput);
            }
        }
    }, [isOpen, searchInput, debouncedSearch, hasInitialized]);


    // const performLocalSearch = async (searchTerm: string) => {
    //     setLocalLoading(true);
    //     try {
    //         const result = await getPaginatedCustomers({
    //             search: searchTerm.trim() || undefined,
    //             status: status,
    //             limit: 50,
    //         });
    //         const newCustomers = result?.data || [];
    //         setFilteredCustomers(newCustomers);
    //         setAllCustomers(prev => mergeCustomers(prev, newCustomers));
    //         return newCustomers;
    //     } catch (error) {
    //         return [];
    //     } finally {
    //         setLocalLoading(false);
    //         setHasInitialized(true);
    //     }
    // };

    const mergeCustomers = (existing: Customer[], newItems: Customer[]) => {
        const merged = [...existing];
        newItems.forEach((newItem) => {
            if (!merged.some((c) => c.id === newItem.id)) {
                merged.push(newItem);
            }
        });
        return merged;
    };

    const displayCustomers = useMemo(() => {
        if (error) return [];
        if (isLoading || localLoading) return [];

        const baseCustomers = filteredCustomers;
        if (selectedCustomer && !baseCustomers.some(c => c.id === selectedCustomer.id)) {
            return [selectedCustomer, ...baseCustomers];
        }
        return baseCustomers;
    }, [filteredCustomers, selectedCustomer, isLoading, localLoading, error]);

    const getCustomerDisplayName = (customer: Customer) => {
        return `${customer.firstName} ${customer.lastName}`;
    };


    return (
        <div className="relative w-full" ref={comboboxRef}>
            <button
                type="button"
                className={`bg-background flex w-full items-center justify-between rounded-md border p-2 text-left ${className} ${isLoading ? 'opacity-70 cursor-not-allowed' : ''
                    }`}
                onClick={() => !isLoading && setIsOpen(!isOpen)}
                disabled={isLoading}
            >
                {isLoading ? (
                    <span className="flex items-center">
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Loading customers...
                    </span>
                ) : error ? (
                    <span className="text-red-500">Error loading customers</span>
                ) : (
                    <>
                        <span className={!selectedCustomer ? "text-muted-foreground" : ""}>
                            {selectedCustomer ? getCustomerDisplayName(selectedCustomer) : placeholder}
                        </span>
                        <ChevronsUpDown className="h-4 w-4 opacity-50" />
                    </>
                )}
            </button>

            {isOpen && (
                <div className="bg-popover animate-in fade-in-0 zoom-in-95 absolute z-10 mt-1 w-full rounded-md border shadow-lg">
                    <div className="border-b p-2">
                        <div className="relative">
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Search customers..."
                                className="w-full rounded border p-2 pl-8 text-sm"
                                autoFocus
                                disabled={isLoading}
                            />
                            {(isLoading || localLoading) && (
                                <Loader2 className="absolute left-2 top-3 h-4 w-4 animate-spin" />
                            )}
                        </div>
                    </div>

                    <div className="max-h-60 overflow-auto">
                        {error ? (
                            <div className="p-4 text-center text-sm text-red-500">
                                Failed to load customers
                            </div>
                        ) : (isLoading || localLoading) && displayCustomers.length === 0 ? (
                            <div className="flex items-center justify-center p-4">
                                <Loader2 className="h-4 w-4 animate-spin" />
                            </div>
                        ) : displayCustomers.length > 0 ? (
                            displayCustomers.map((customer) => (
                                <div
                                    key={customer.id}
                                    className={`hover:bg-accent flex cursor-pointer items-center px-4 py-2 text-sm ${value === customer.id ? "bg-accent" : ""
                                        }`}
                                    onClick={() => {
                                        onChange(customer.id);
                                        setIsOpen(false);
                                    }}
                                >
                                    <span className="flex-grow">{getCustomerDisplayName(customer)}</span>
                                    {value === customer.id && <Check className="h-4 w-4" />}
                                    {!filteredCustomers.some((c) => c.id === customer.id) && (
                                        <span className="text-muted-foreground ml-2 text-xs">
                                            (Not in current search)
                                        </span>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="text-muted-foreground px-4 py-2 text-sm">
                                {searchInput ? "No matching customers found" : "No customers available"}
                            </div>
                        )}
                    </div>

                    {onAddNewCustomer && (
                        <div className="border-t p-2">
                            <Button
                                variant="outline"
                                size="sm"
                                className="h-9 w-full cursor-pointer text-sm font-normal"
                                onClick={() => {
                                    // Check if searchInput looks like an email and pass it
                                    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                                    const potentialEmail = searchInput.trim();
                                    const isValidEmail = emailRegex.test(potentialEmail);

                                    onAddNewCustomer?.(isValidEmail ? potentialEmail : undefined);
                                    setIsOpen(false);
                                }}
                                disabled={isLoading}
                            >
                                <PlusIcon className="mr-2 h-4 w-4" />
                                Add New Customer
                            </Button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}