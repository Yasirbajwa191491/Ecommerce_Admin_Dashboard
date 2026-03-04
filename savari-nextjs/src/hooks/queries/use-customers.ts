"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { type Customer } from "~/lib/types/customer"
import { type CreateCustomerData, type UpdateCustomerData } from "~/lib/validations/customer"
import {
    createCustomer,
    deleteCustomer,
    getCustomerById,
    getPaginatedCustomers,
    updateCustomer,
    type CustomerQueryParams
} from "~/server/customers"

// ✅ Query Keys - Centralized and typed
const QUERY_KEYS = {
    customers: ["customers"] as const,
    customersWithParams: (params: Partial<CustomerQueryParams>) => ["customers", params] as const,
    customerById: (id: string) => ["customers", "detail", id] as const,
} as const

// ✅ Fetch Customers with Pagination, Filters, and Search
export function useCustomers(params: Partial<CustomerQueryParams> = {}) {
    return useQuery({
        queryKey: QUERY_KEYS.customersWithParams(params),
        queryFn: async () => {
            try {
                const result = await getPaginatedCustomers(params)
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

// ✅ Fetch Single Customer by ID
export function useCustomer(id: string) {
    return useQuery({
        queryKey: QUERY_KEYS.customerById(id),
        queryFn: async () => {
            try {
                const result = await getCustomerById(id)
                return result
            } catch (error) {
                throw error
            }
        },
        enabled: !!id,
        staleTime: 1000 * 60 * 5, // 5 minutes - longer cache for individual customers
        gcTime: 1000 * 60 * 15, // 15 minutes - keep in memory longer
    })
}

// ✅ Add Customer
export function useAddCustomer() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: CreateCustomerData) => {
            const result = await createCustomer(data)
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to add customer")
            }
            return result
        },
        onSuccess: (result) => {
            // Invalidate all customer queries to refresh the data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customers })

            toast.success("Customer added successfully")
        },
        onError: (error) => {
            toast.error(error.message || "Failed to add customer")
        },
    })
}

// ✅ Edit Customer
export function useEditCustomer() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: UpdateCustomerData }) => {
            const result = await updateCustomer(id, data)
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to update customer")
            }
            return { id, data: result.customer }
        },
        onMutate: async ({ id, data }) => {
            // Cancel any outgoing refetches
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.customers })

            // Optimistically update all customer queries
            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.customers },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.map((customer: Customer) =>
                            customer.id === id ? { ...customer, ...data } : customer
                        )
                    }
                }
            )

            // Also update single customer cache if it exists
            queryClient.setQueryData(
                QUERY_KEYS.customerById(id),
                (old: Customer | undefined) => {
                    return old ? { ...old, ...data } : old
                }
            )
        },
        onSuccess: ({ id }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customers })
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customerById(id) })

            toast.success("Customer updated successfully")
        },
        onError: (error, { id }) => {
            // Invalidate to refetch fresh data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customers })
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customerById(id) })
            toast.error(error.message || "Failed to update customer")
        },
    })
}

// ✅ Delete Customer
export function useDeleteCustomer() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteCustomer(id)
            return { id, result }
        },
        onMutate: async (id: string) => {
            // Cancel any outgoing refetches
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.customers })

            // Get the customer data before deletion for rollback
            const previousCustomer = queryClient.getQueryData(QUERY_KEYS.customerById(id))

            // Optimistically remove the customer from all queries
            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.customers },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.filter((customer: Customer) => customer.id !== id),
                        meta: {
                            ...old.meta,
                            total: Math.max(0, old.meta.total - 1)
                        }
                    }
                }
            )

            return { previousCustomer }
        },
        onSuccess: ({ id }) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customers })
            // Remove single customer cache
            queryClient.removeQueries({ queryKey: QUERY_KEYS.customerById(id) })
            toast.success("Customer deleted successfully")
        },
        onError: (error, id, context) => {
            // Rollback optimistic update
            if (context?.previousCustomer) {
                queryClient.setQueryData(QUERY_KEYS.customerById(id), context.previousCustomer)
            }
            // Invalidate to refetch fresh data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.customers })
            toast.error(error.message || "Failed to delete customer")
        },
    })
} 