"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
    createNominalCode,
    deleteNominalCode,
    getAllNominalCodes,
    setPrimaryNominalCode,
    updateNominalCode,
    unmarkPrimaryNominalCode
} from "~/server/nominal-codes"
import { useActiveOperator } from "./use-auth"

// Type for nominal code data
interface NominalCode {
    id: string
    title: string
    primary: string
    nominalNumber: number
    vat: string
    createdAt: Date | null
    updatedAt: Date | null
    createdBy: string | null
}

// Query Keys
const QUERY_KEYS = {
    nominalCodes: (operatorId: string | null) => ['nominal-codes', operatorId] as const,
}

// ✅ Fetch Nominal Codes
export function useNominalCodes() {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null),
        queryFn: async () => {
            const result = await getAllNominalCodes()
            return result || []
        },
        enabled: !!activeOperator?.id, // Only fetch when we have an active operator
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    })
}

// ✅ Add Nominal Code
export function useAddNominalCode() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (data: {
            title: string
            nominalNumber: number
            vat: string
        }) => {
            const result = await createNominalCode(data)
            if (!result.success) {
                throw new Error(result.error || "Failed to add nominal code")
            }
            return result
        },
        onMutate: async (data) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })

            const previousNominalCodes = queryClient.getQueryData<NominalCode[]>(QUERY_KEYS.nominalCodes(activeOperator?.id || null))

            const optimisticNominalCode: NominalCode = {
                id: `temp-${Date.now()}`,
                title: data.title,
                nominalNumber: data.nominalNumber,
                vat: data.vat,
                primary: "No",
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: "Current User",
            }

            queryClient.setQueryData<NominalCode[]>(
                QUERY_KEYS.nominalCodes(activeOperator?.id || null),
                (old = []) => [...old, optimisticNominalCode]
            )

            return { previousNominalCodes }
        },
        onError: (error, variables, context) => {
            if (context?.previousNominalCodes) {
                queryClient.setQueryData(QUERY_KEYS.nominalCodes(activeOperator?.id || null), context.previousNominalCodes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Nominal code added successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })
        },
    })
}

// ✅ Edit Nominal Code
export function useEditNominalCode() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ id, updates }: { id: string; updates: { title?: string; nominalNumber?: number; vat?: string } }) => {
            const result = await updateNominalCode(id, updates)
            if (!result.success) {
                throw new Error(result.error || "Failed to update nominal code")
            }
            return result
        },
        onMutate: async ({ id, updates }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })

            const previousNominalCodes = queryClient.getQueryData<NominalCode[]>(QUERY_KEYS.nominalCodes(activeOperator?.id || null))

            queryClient.setQueryData<NominalCode[]>(
                QUERY_KEYS.nominalCodes(activeOperator?.id || null),
                (old = []) => old.map(item =>
                    item.id === id
                        ? { ...item, ...updates, updatedAt: new Date() }
                        : item
                )
            )
            return { previousNominalCodes }
        },
        onError: (error, variables, context) => {
            if (context?.previousNominalCodes) {
                queryClient.setQueryData(QUERY_KEYS.nominalCodes(activeOperator?.id || null), context.previousNominalCodes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Nominal code updated successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })
        },
    })
}

// ✅ Set Primary Nominal Code
export function useSetPrimaryNominalCode() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await setPrimaryNominalCode(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to set primary nominal code")
            }
            return result
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })

            const previousNominalCodes = queryClient.getQueryData<NominalCode[]>(QUERY_KEYS.nominalCodes(activeOperator?.id || null))

            queryClient.setQueryData<NominalCode[]>(
                QUERY_KEYS.nominalCodes(activeOperator?.id || null),
                (old = []) => old.map(item => ({
                    ...item,
                    primary: item.id === id ? "Yes" : "No",
                    updatedAt: new Date()
                }))
            )

            return { previousNominalCodes }
        },
        onError: (error, variables, context) => {
            if (context?.previousNominalCodes) {
                queryClient.setQueryData(QUERY_KEYS.nominalCodes(activeOperator?.id || null), context.previousNominalCodes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Primary nominal code set successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })
        },
    })
}

// ✅ Delete Nominal Code
export function useDeleteNominalCode() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteNominalCode(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete nominal code")
            }
            return result
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })

            const previousNominalCodes = queryClient.getQueryData<NominalCode[]>(QUERY_KEYS.nominalCodes(activeOperator?.id || null))

            queryClient.setQueryData<NominalCode[]>(
                QUERY_KEYS.nominalCodes(activeOperator?.id || null),
                (old = []) => old.filter(item => item.id !== id)
            )

            return { previousNominalCodes }
        },
        onError: (error, variables, context) => {
            if (context?.previousNominalCodes) {
                queryClient.setQueryData(QUERY_KEYS.nominalCodes(activeOperator?.id || null), context.previousNominalCodes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Nominal code deleted successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })
        },
    })
} 

export function useUnsetPrimaryNominalCode() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await unmarkPrimaryNominalCode(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to unset primary nominal code")
            }
            return result
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })

            const previousNominalCodes = queryClient.getQueryData<NominalCode[]>(QUERY_KEYS.nominalCodes(activeOperator?.id || null))

            queryClient.setQueryData<NominalCode[]>(
                QUERY_KEYS.nominalCodes(activeOperator?.id || null),
                (old = []) => old.map(item => ({
                    ...item,
                    primary: item.id === id ? "No" : item.primary,
                    updatedAt: new Date()
                }))
            )

            return { previousNominalCodes }
        },
        onError: (error, _variables, context) => {
            if (context?.previousNominalCodes) {
                queryClient.setQueryData(QUERY_KEYS.nominalCodes(activeOperator?.id || null), context.previousNominalCodes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Primary nominal code unset successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.nominalCodes(activeOperator?.id || null) })
        },
    })
}