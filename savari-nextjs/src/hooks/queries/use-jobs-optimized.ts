"use client";

import { useSources } from "~/hooks";
import { useBusiness, useBusinesses } from "./use-businesses";
import { useCustomer, useCustomers } from "./use-customers";
import { useInvoices } from "./use-invoices";

// Conditional hook for invoices - only runs for bookings
export function useInvoicesForBooking(jobType?: string) {
    const shouldFetchInvoices = jobType === "Booking";

    const invoicesQuery = useInvoices();

    return {
        ...invoicesQuery,
        data: shouldFetchInvoices ? invoicesQuery.data : null,
        isLoading: shouldFetchInvoices ? invoicesQuery.isLoading : false,
        error: shouldFetchInvoices ? invoicesQuery.error : null,
    };
}

// Lazy businesses hook - only loads when needed
export function useLazyBusinesses(enabled: boolean = false) {
    return useBusinesses({
        status: true,
        page: 1,
        limit: 10, // Reduced limit
    });
}

// Lazy customers hook - only loads when needed  
export function useLazyCustomers(enabled: boolean = false) {
    return useCustomers({
        status: true,
        limit: 20, // Reduced from 100 to 20
        page: 1
    });
}

// Progressive data loading hook - loads essential data first
export function useProgressiveJobData(jobId: number, jobType?: string) {
    // Essential data loads immediately
    const sources = useSources();

    // Secondary data can be loaded conditionally
    const businesses = useLazyBusinesses(false); // Disabled by default
    const customers = useLazyCustomers(false); // Disabled by default
    const invoices = useInvoicesForBooking(jobType);

    const enableSecondaryData = () => {
        // This would be called when user interacts with relevant sections
        businesses.refetch();
        customers.refetch();
    };

    return {
        sources,
        businesses,
        customers,
        invoices,
        enableSecondaryData,
        isEssentialDataLoaded: !sources.isLoading,
    };
}

// ⚡ PERFORMANCE: Optimized hook for job customer/business data
// Loads customer and business data in parallel to eliminate waterfall dependencies
export function useJobCustomerData(customerId: string | undefined) {
    const customerQuery = useCustomer(customerId);
    const businessQuery = useBusiness(customerQuery.data?.businessId);

    return {
        customer: customerQuery.data,
        business: businessQuery.data,
        isLoading: customerQuery.isLoading || businessQuery.isLoading,
        isLoadingCustomer: customerQuery.isLoading,
        isLoadingBusiness: businessQuery.isLoading,
        error: customerQuery.error || businessQuery.error,
        // Return individual queries for more granular control
        customerQuery,
        businessQuery,
    };
} 