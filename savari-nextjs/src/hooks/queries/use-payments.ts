"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useActiveOperator } from "~/hooks/queries/use-auth";
import {
    createPayments,
    getPaginatedPayments,
    getPaymentStats,
    type PaymentQueryParams
} from "~/server/payments";

// Query Keys
export const PAYMENT_QUERY_KEYS = {
    payments: (params?: Partial<PaymentQueryParams>) => ["payments", params] as const,
    stats: ["payments", "stats"] as const,
} as const;

// Get Payment Statistics
export function usePaymentStats() {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: PAYMENT_QUERY_KEYS.stats,
        queryFn: () => getPaymentStats(),
        enabled: !!activeOperator?.id,
        staleTime: 5 * 60 * 1000, // 5 minutes
        refetchOnWindowFocus: false,
    });
}

// Get Paginated Payments
export function usePayments(params: Partial<PaymentQueryParams> = {}) {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: PAYMENT_QUERY_KEYS.payments(params),
        queryFn: () => getPaginatedPayments(params, activeOperator?.id!),
        enabled: !!activeOperator?.id,
        keepPreviousData: true,
        staleTime: 2 * 60 * 1000, // 2 minutes
    });
}

// Create Payments Mutation
export function useCreatePayments() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: (data: any[]) => createPayments(data, activeOperator?.id!),
        onSuccess: () => {
            toast.success("Payments created successfully");
            // Invalidate related queries
            queryClient.invalidateQueries({ queryKey: ["payments"] });
            queryClient.invalidateQueries({ queryKey: ["invoices"] });
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to create payments");
        },
    });
} 