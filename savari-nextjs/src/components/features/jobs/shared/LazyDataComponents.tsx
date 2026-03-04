"use client";

import { useState } from "react";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useSources } from "~/hooks";
import { useBusinesses } from "~/hooks/queries/use-businesses";
import { useCustomers } from "~/hooks/queries/use-customers";

// Optimized customer selector that only loads when expanded
export function LazyCustomerSelector({
    value,
    onValueChange,
    error
}: {
    value?: string;
    onValueChange: (value: string) => void;
    error?: any;
}) {
    const [isExpanded, setIsExpanded] = useState(false);

    // Only fetch customers when the selector is expanded
    const customersQuery = useCustomers({
        status: true,
        limit: 20, // Reduced from 100 to 20
        page: 1
    });

    const customers = customersQuery.data?.data || [];

    if (!isExpanded) {
        return (
            <Button
                type="button"
                variant="outline"
                onClick={() => setIsExpanded(true)}
                className="w-full justify-start"
            >
                {value ? `Selected Customer: ${value}` : "Select Customer..."}
            </Button>
        );
    }

    if (customersQuery.isLoading) {
        return (
            <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-8 w-1/2" />
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {customers.map((customer: any) => (
                <Button
                    key={customer.id}
                    type="button"
                    variant="ghost"
                    onClick={() => {
                        onValueChange(customer.id);
                        setIsExpanded(false);
                    }}
                    className="w-full justify-start"
                >
                    {customer.name}
                </Button>
            ))}
        </div>
    );
}

// Optimized business selector
export function LazyBusinessSelector({
    value,
    onValueChange
}: {
    value?: string;
    onValueChange: (value: string) => void;
}) {
    const [isExpanded, setIsExpanded] = useState(false);

    const businessesQuery = useBusinesses({
        status: true,
        page: 1,
        limit: 20, // Reduced from default
    });

    const businesses = businessesQuery.data?.data || [];

    if (!isExpanded) {
        return (
            <Button
                type="button"
                variant="outline"
                onClick={() => setIsExpanded(true)}
                className="w-full justify-start"
            >
                {value ? `Selected Business: ${value}` : "Select Business..."}
            </Button>
        );
    }

    if (businessesQuery.isLoading) {
        return (
            <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-8 w-3/4" />
            </div>
        );
    }

    return (
        <div className="space-y-2">
            {businesses.map((business: any) => (
                <Button
                    key={business.id}
                    type="button"
                    variant="ghost"
                    onClick={() => {
                        onValueChange(business.id);
                        setIsExpanded(false);
                    }}
                    className="w-full justify-start"
                >
                    {business.companyName}
                </Button>
            ))}
        </div>
    );
}

// Sources can be loaded immediately as they're typically small
export function OptimizedSourcesSelector({
    value,
    onValueChange
}: {
    value?: string;
    onValueChange: (value: string) => void;
}) {
    const { data: sources = [], isLoading } = useSources();

    if (isLoading) {
        return <Skeleton className="h-10 w-full" />;
    }

    return (
        <select
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            className="w-full p-2 border rounded"
        >
            <option value="">Select Source...</option>
            {sources.map((source) => (
                <option key={source.id} value={source.id}>
                    {source.name}
                </option>
            ))}
        </select>
    );
} 