"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
    createLuggageType,
    deleteLuggageType,
    getAllLuggageTypes,
    reorderLuggageTypes,
    updateLuggageType,
} from "~/server/luggage-type"
import { useActiveOperator } from "./use-auth"

// Type for luggage type data 
export type LuggageType = {
    id: string
    name: string
    description?: string | null
    position: number
    createdAt: Date | null
    updatedAt: Date | null
    createdBy: string | null
}

type ReorderLuggageTypeInput = {
    id: string
    name: string
    position: number
}

// Query Keys
const QUERY_KEYS = {
    luggageTypes: (operatorId: string | null) =>
        ["luggage-types", operatorId] as const,
}

// ✅ Fetch Luggage Types
export function useLuggageTypes() {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
        queryFn: async () => {
            const result = await getAllLuggageTypes()
            return result || []
        },
        enabled: !!activeOperator?.id,
        staleTime: 1000 * 60 * 5,
        gcTime: 1000 * 60 * 10,
    })
}

// ✅ Add Luggage Type
export function useAddLuggageType() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (data: { name: string; description?: string }) => {
            const result = await createLuggageType(data)
            if (!result.success) {
                throw new Error(result.error || "Failed to add luggage type")
            }
            return result
        },
        onMutate: async (data) => {
            await queryClient.cancelQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })

            const previousLuggageTypes =
                queryClient.getQueryData<LuggageType[]>(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null)
                )

            const optimisticItem: LuggageType = {
                id: `temp-${Date.now()}`,
                name: data.name,
                description: data.description || null,
                position: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: "Current User",
            }

            queryClient.setQueryData<LuggageType[]>(
                QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                (old = []) => [
                    optimisticItem,
                    ...old.map((item) => ({ ...item, position: item.position + 1 })),
                ]
            )

            return { previousLuggageTypes }
        },
        onError: (error, _, context) => {
            if (context?.previousLuggageTypes) {
                queryClient.setQueryData(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                    context.previousLuggageTypes
                )
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success(`luggage types added successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })
        },
    })
}

// ✅ Edit Luggage Type
export function useEditLuggageType() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({
            id,
            data,
        }: {
            id: string
            data: { name?: string; description?: string }
        }) => {
            const result = await updateLuggageType(id, data)
            if (!result.success) {
                throw new Error(result.error || "Failed to update luggage type")
            }
            return result
        },
        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })

            const previousLuggageTypes =
                queryClient.getQueryData<LuggageType[]>(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null)
                )

            queryClient.setQueryData<LuggageType[]>(
                QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                (old = []) =>
                    old.map((item) =>
                        item.id === id
                            ? { ...item, ...data, updatedAt: new Date() }
                            : item
                    )
            )

            return { previousLuggageTypes }
        },
        onError: (error, _, context) => {
            if (context?.previousLuggageTypes) {
                queryClient.setQueryData(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                    context.previousLuggageTypes
                )
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success(`Luggage type updated successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })
        },
    })
}

// ✅ Delete Luggage Type
export function useDeleteLuggageType() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteLuggageType(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete luggage type")
            }
            return result
        },
        onMutate: async (id) => {
            await queryClient.cancelQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })

            const previousLuggageTypes =
                queryClient.getQueryData<LuggageType[]>(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null)
                )

            queryClient.setQueryData<LuggageType[]>(
                QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                (old = []) => old.filter((item) => item.id !== id)
            )

            return { previousLuggageTypes }
        },
        onError: (error, _, context) => {
            if (context?.previousLuggageTypes) {
                queryClient.setQueryData(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                    context.previousLuggageTypes
                )
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success(`Luggage type deleted successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })
        },
    })
}

// ✅ Reorder Luggage Types
export function useReorderLuggageTypes() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (orderedItems: ReorderLuggageTypeInput[]) => {
            const orderedIds = orderedItems.map((item) => item.id)
            const result = await reorderLuggageTypes(orderedIds)
            if (!result.success) {
                throw new Error(result.error || "Failed to reorder luggage types")
            }
            return result
        },
        onMutate: async (orderedItems) => {
            await queryClient.cancelQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })

            const previousLuggageTypes =
                queryClient.getQueryData<LuggageType[]>(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null)
                )

            queryClient.setQueryData<LuggageType[]>(
                QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                (old = []) =>
                    orderedItems.map((newItem) => {
                        const original = old.find((v) => v.id === newItem.id)
                        return {
                            ...original!,
                            position: newItem.position,
                        }
                    })
            )

            return { previousLuggageTypes }
        },
        onError: (error, _, context) => {
            if (context?.previousLuggageTypes) {
                queryClient.setQueryData(
                    QUERY_KEYS.luggageTypes(activeOperator?.id || null),
                    context.previousLuggageTypes
                )
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success(`Luggage type reordered successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.luggageTypes(activeOperator?.id || null),
            })
        },
    })
}
