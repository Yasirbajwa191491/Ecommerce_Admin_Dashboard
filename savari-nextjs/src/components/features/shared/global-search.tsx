"use client";

import { Calendar, CreditCard, FileText, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
} from "~/components/ui/command";
import { useGlobalSearch } from "~/hooks/queries/use-global-search";
import { cn } from "~/lib/utils";
import type { SearchResult } from "~/server/search";

const typeIcons = {
    quote: FileText,
    booking: Calendar,
    invoice: CreditCard,
};

const typeColors = {
    quote: "bg-blue-50 text-blue-700 border-blue-200",
    booking: "bg-green-50 text-green-700 border-green-200",
    invoice: "bg-orange-50 text-orange-700 border-orange-200",
};

function formatAmount(amount: number): string {
    return new Intl.NumberFormat('en-GB', {
        style: 'currency',
        currency: 'GBP',
        minimumFractionDigits: 0,
    }).format(amount / 100); // Convert from pence to pounds
}

function formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(date));
}

interface SearchResultItemProps {
    result: SearchResult;
    onSelect: () => void;
}

function SearchResultItem({ result, onSelect }: SearchResultItemProps) {
    const Icon = typeIcons[result.type];

    return (
        <CommandItem
            key={result.id}
            value={`${result.reference} ${result.title} ${result.customerName} ${result.businessName || ''}`}
            onSelect={onSelect}
            className="flex items-center gap-3 px-4 py-3 cursor-pointer"
        >
            <div className={cn("flex items-center justify-center w-8 h-8 rounded-lg", typeColors[result.type])}>
                <Icon className="w-4 h-4" />
            </div>

            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-sm truncate">{result.title}</p>
                    <Badge variant="secondary" className="text-xs capitalize">
                        {result.type}
                    </Badge>
                </div>

                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{result.subtitle}</span>
                    <span>•</span>
                    <span>{result.status}</span>
                    {result.amount && result.amount > 0 && (
                        <>
                            <span>•</span>
                            <span className="font-medium">{formatAmount(result.amount)}</span>
                        </>
                    )}
                    <span>•</span>
                    <span>{formatDate(result.date)}</span>
                </div>
            </div>

            <div className="text-xs text-muted-foreground font-mono bg-muted/50 px-2 py-1 rounded">
                {result.reference}
            </div>
        </CommandItem>
    );
}

export function GlobalSearch() {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const router = useRouter();

    const { data: results = [], isLoading } = useGlobalSearch(query, open);

    // Keyboard shortcut: Cmd+K (Mac) or Ctrl+K (Windows/Linux)
    useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                setOpen((open) => !open);
            }
        };

        document.addEventListener("keydown", down);
        return () => document.removeEventListener("keydown", down);
    }, []);

    // Clear query when dialog closes
    useEffect(() => {
        if (!open) {
            setQuery("");
        }
    }, [open]);

    const handleSelect = (result: SearchResult) => {
        setOpen(false);
        router.push(result.url);
    };

    // Group results by type
    const groupedResults = results.reduce((acc, result) => {
        if (!acc[result.type]) acc[result.type] = [];
        acc[result.type].push(result);
        return acc;
    }, {} as Record<string, SearchResult[]>);

    return (
        <>
            <Button
                variant="outline"
                className={cn(
                    "relative h-9 w-9 p-0 xl:h-10 xl:w-60 xl:justify-start xl:px-3 xl:py-2"
                )}
                onClick={() => setOpen(true)}
            >
                <Search className="h-4 w-4 xl:mr-2" />
                <span className="hidden xl:inline-flex">Search...</span>
                <kbd className="pointer-events-none absolute right-1.5 top-2 hidden h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 xl:flex">
                    <span className="text-xs">⌘</span>K
                </kbd>
            </Button>

            <CommandDialog
                open={open}
                onOpenChange={setOpen}
                title="Global Search"
                description="Search across quotes, bookings, and invoices"
            >
                <CommandInput
                    placeholder="Search quotes, bookings, invoices..."
                    value={query}
                    onValueChange={setQuery}
                />
                <CommandList>
                    {query.length < 2 && (
                        <div className="py-6 text-center text-sm text-muted-foreground">
                            Type at least 2 characters to search
                        </div>
                    )}

                    {query.length >= 2 && isLoading && (
                        <div className="py-6 text-center text-sm text-muted-foreground">
                            Searching...
                        </div>
                    )}

                    {query.length >= 2 && !isLoading && results.length === 0 && (
                        <CommandEmpty>No results found for "{query}"</CommandEmpty>
                    )}

                    {Object.entries(groupedResults).map(([type, typeResults], index) => (
                        <div key={type}>
                            {index > 0 && <CommandSeparator />}
                            <CommandGroup
                                heading={`${type.charAt(0).toUpperCase() + type.slice(1)}s (${typeResults.length})`}
                            >
                                {typeResults.map((result) => (
                                    <SearchResultItem
                                        key={result.id}
                                        result={result}
                                        onSelect={() => handleSelect(result)}
                                    />
                                ))}
                            </CommandGroup>
                        </div>
                    ))}
                </CommandList>

                <div className="border-t p-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-2">
                            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono font-medium">
                                ↑↓
                            </kbd>
                            <span>Navigate</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono font-medium">
                                ↵
                            </kbd>
                            <span>Select</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono font-medium">
                                ESC
                            </kbd>
                            <span>Close</span>
                        </div>
                    </div>
                </div>
            </CommandDialog>
        </>
    );
} 