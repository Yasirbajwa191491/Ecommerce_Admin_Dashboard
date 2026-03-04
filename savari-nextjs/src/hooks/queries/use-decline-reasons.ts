"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
// TODO: Update these imports once server functions are migrated to handle operator context internally
// For now, these will need to be updated when the server functions are migrated
import {
    createDeclineReason,
    deleteDeclineReason,
    getAllDeclineReasons,
    reorderDeclineReasons,
    updateDeclineReason
} from "~/server/decline-reasons"
import { useActiveOperator } from './use-auth'

export type DeclineReason = {
    id: string
    name: string
    type: "bookings" | "quotes"
    description?: string
    position: number
    createdAt: Date | null
    updatedAt: Date | null
    createdBy: string | null
}

// Query Keys
const QUERY_KEYS = {
    declineReasonsByType: (operatorId: string | null, type: 'bookings' | 'quotes') => ['decline-reasons', operatorId, type] as const,
}

// ✅ Fetch Decline Reasons by Type
export function useDeclineReasonsByType(type: 'bookings' | 'quotes') {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type),
        queryFn: async () => {
            const result = await getAllDeclineReasons(type)
            return result || []
        },
        enabled: !!activeOperator?.id, // Only fetch when we have an active operator
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    })
}

// ✅ Add Decline Reason
export function useAddDeclineReason() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ name, type }: { name: string; type: 'bookings' | 'quotes' }) => {
            const result = await createDeclineReason({ name, type })
            if (!result.success) {
                throw new Error(result.error || "Failed to add decline reason")
            }
            return result
        },
        onMutate: async ({ name, type }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type) })

            const previousDeclineReasons = queryClient.getQueryData<DeclineReason[]>(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type))

            const optimisticDeclineReason: DeclineReason = {
                id: `temp-${Date.now()}`,
                name,
                type,
                position: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: "Current User",
            }

            queryClient.setQueryData<DeclineReason[]>(
                QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type),
                (old = []) => [optimisticDeclineReason, ...old.map(item => ({ ...item, position: item.position + 1 }))]
            )

            return { previousDeclineReasons, type }
        },
        onError: (error, variables, context) => {
            if (context?.previousDeclineReasons && context.type) {
                queryClient.setQueryData(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, context.type), context.previousDeclineReasons)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Decline reason added successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'decline-reasons' })
        },
    })
}

// ✅ Edit Decline Reason
export function useEditDeclineReason() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ id, name, type }: { id: string; name: string; type: 'bookings' | 'quotes' }) => {
            const result = await updateDeclineReason(id, { name })
            if (!result.success) {
                throw new Error(result.error || "Failed to update decline reason")
            }
            return result
        },
        onMutate: async ({ id, name, type }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type) })

            const previousDeclineReasons = queryClient.getQueryData<DeclineReason[]>(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type))

            queryClient.setQueryData<DeclineReason[]>(
                QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type),
                (old = []) => old.map(item =>
                    item.id === id
                        ? { ...item, name, updatedAt: new Date() }
                        : item
                )
            )

            return { previousDeclineReasons, type }
        },
        onError: (error, variables, context) => {
            if (context?.previousDeclineReasons && context.type) {
                queryClient.setQueryData(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, context.type), context.previousDeclineReasons)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Decline reason updated successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'decline-reasons' })
        },
    })
}

// ✅ Delete Decline Reason
export function useDeleteDeclineReason() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ id, type }: { id: string; type: 'bookings' | 'quotes' }) => {
            const result = await deleteDeclineReason(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete decline reason")
            }
            return result
        },
        onMutate: async ({ id, type }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type) })

            const previousDeclineReasons = queryClient.getQueryData<DeclineReason[]>(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type))

            queryClient.setQueryData<DeclineReason[]>(
                QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type),
                (old = []) => old.filter(item => item.id !== id)
            )

            return { previousDeclineReasons, type }
        },
        onError: (error, variables, context) => {
            if (context?.previousDeclineReasons && context.type) {
                queryClient.setQueryData(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, context.type), context.previousDeclineReasons)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Decline reason deleted successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'decline-reasons' })
        },
    })
}

// ✅ Reorder Decline Reasons
export function useReorderDeclineReasons() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ orderedItems, type }: { orderedItems: DeclineReason[]; type: 'bookings' | 'quotes' }) => {
            const orderedIds = orderedItems.map(item => item.id)
            const result = await reorderDeclineReasons(type, orderedIds)
            if (!result.success) {
                throw new Error("Failed to reorder decline reasons")
            }
            return result
        },
        onMutate: async ({ orderedItems, type }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type) })

            const previousDeclineReasons = queryClient.getQueryData<DeclineReason[]>(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type))

            queryClient.setQueryData<DeclineReason[]>(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, type), orderedItems)

            return { previousDeclineReasons, type }
        },
        onError: (error, variables, context) => {
            if (context?.previousDeclineReasons && context.type) {
                queryClient.setQueryData(QUERY_KEYS.declineReasonsByType(activeOperator?.id || null, context.type), context.previousDeclineReasons)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Decline reasons reordered successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'decline-reasons' })
        },
    })
} 