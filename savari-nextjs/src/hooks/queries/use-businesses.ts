"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { type CreateBusinessData, type UpdateBusinessData } from "~/lib/validations/business-profile"
import {
    createBusiness,
    getBusinessById,
    getPaginatedBusinesses,
    updateBusiness,
    type BusinessQueryParams
} from "~/server/business"
import { getCustomersByBusiness } from "~/server/customers"
import { type Business } from "~/types/business"

// ✅ Query Keys - Centralized and typed
const QUERY_KEYS = {
    businesses: ["businesses"] as const,
    businessesWithParams: (params: Partial<BusinessQueryParams>) => ["businesses", params] as const,
    businessById: (id: string) => ["businesses", "detail", id] as const,
    businessCustomers: (businessId: string) => ["businesses", "customers", businessId] as const,
} as const

// ✅ Fetch Businesses with Pagination, Filters, and Search
export function useBusinesses(params: Partial<BusinessQueryParams> = {}) {
    return useQuery({
        queryKey: QUERY_KEYS.businessesWithParams(params),
        queryFn: async () => {
            try {
                const result = await getPaginatedBusinesses(params)
                return result
            } catch (error) {
                throw error
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on validation errors or auth errors
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    })
}

// ✅ Fetch Single Business by ID
export function useBusiness(id: string) {
    return useQuery({
        queryKey: QUERY_KEYS.businessById(id),
        queryFn: async () => {
            try {
                const result = await getBusinessById(id)
                return result
            } catch (error) {
                throw error
            }
        },
        enabled: !!id,
        staleTime: 1000 * 60 * 5, // 5 minutes - longer cache for individual businesses  
        gcTime: 1000 * 60 * 15, // 15 minutes - keep in memory longer
    })
}

// ✅ Add Business
export function useAddBusiness() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: CreateBusinessData) => {
            const result = await createBusiness(data)
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to add business")
            }
            return result
        },
        onSuccess: (result) => {
            // Invalidate all business queries to refresh the data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.businesses })

            toast.success("Business added successfully")
        },
        onError: (error) => {
            toast.error(error.message || "Failed to add business")
        },
    })
}

// ✅ Edit Business
export function useEditBusiness() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateBusinessData }) => {
            const result = await updateBusiness(id, data)
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to update business")
            }

            return { id, data: result.business }
        },
        onMutate: async ({ id, data }) => {
            // Cancel any outgoing refetches
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.businesses })

            // Optimistically update all business queries
            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.businesses },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.map((business: Business) =>
                            business.id === id ? { ...business, ...data } : business
                        )
                    }
                }
            )

            // Also update single business cache if it exists
            queryClient.setQueryData(
                QUERY_KEYS.businessById(id),
                (old: Business | undefined) => {
                    return old ? { ...old, ...data } : old
                }
            )
        },
        onSuccess: ({ id }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.businesses })
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.businessById(id) })

            toast.success("Business updated successfully")
        },
        onError: (error, { id }) => {
            // Invalidate to refetch fresh data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.businesses })
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.businessById(id) })
            toast.error(error.message || "Failed to update business")
        },
    })
}

// ✅ Fetch Business Customers
export function useBusinessCustomers(businessId: string) {
    return useQuery({
        queryKey: QUERY_KEYS.businessCustomers(businessId),
        queryFn: async () => {
            try {
                const result = await getCustomersByBusiness(businessId)
                return result
            } catch (error) {
                throw error
            }
        },
        enabled: !!businessId,
        staleTime: 1000 * 60 * 2, // 2 minutes
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on validation errors or auth errors
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
    })
} 