"use client"
import { Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Input } from "~/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useDebounce } from "~/hooks/useDebounce";

interface StatusTabsProps {
    value: boolean; // Changed from string to boolean
    onValueChange: (value: boolean) => void;
    onSearch: (term: string) => void;
    placeholder?: string; // Optional placeholder for the search input
}

export function StatusTabs({ value, onValueChange, onSearch, placeholder }: StatusTabsProps) {
    const [searchTerm, setSearchTerm] = useState("");
    const debouncedSearchTerm = useDebounce(searchTerm, 500);

    const isInitialRender = useRef(true);

    useEffect(() => {
        if (isInitialRender.current) {
            isInitialRender.current = false;
            return;
        }

        if (debouncedSearchTerm === "" || debouncedSearchTerm.length >= 2) {
            onSearch(debouncedSearchTerm);
        }
    }, [debouncedSearchTerm, onSearch]);

    const handleClearSearch = () => {
        setSearchTerm("");
        onSearch("");
    };

    const handleTabChange = (tabValue: string) => {
        // Convert string tab value to boolean
        onValueChange(tabValue === "active");
    };

    // Convert boolean value to string for the Tabs component
    const tabValue = value ? "active" : "inactive";

    return (
        <div className="flex items-center gap-4">
            <div className="relative w-72">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                {searchTerm && (
                    <X
                        className="absolute right-2 top-2.5 h-4 w-4 text-muted-foreground cursor-pointer"
                        onClick={handleClearSearch}
                    />
                )}
                <Input
                    placeholder={placeholder || "Search Customers..."}
                    className="pl-8"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
            <div className="ml-auto">
                <Tabs value={tabValue} onValueChange={handleTabChange} className="w-auto">
                    <TabsList>
                        <TabsTrigger value="active">Active</TabsTrigger>
                        <TabsTrigger value="inactive">Inactive</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>
        </div>
    );
}