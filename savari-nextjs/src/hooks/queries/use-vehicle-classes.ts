"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
    createVehicleClass,
    deleteVehicleClass,
    getAllVehicleClasses,
    reorderVehicleClasses,
    updateVehicleClass
} from "~/server/vehicle-classes"
import { useActiveOperator } from './use-auth'

// Type for vehicle class data
export type VehicleClass = {
    id: string
    name: string
    description?: string | null
    position: number
    createdAt: Date | null
    updatedAt: Date | null
    createdBy: string | null
}

// Query Keys
const QUERY_KEYS = {
    vehicleClasses: (operatorId: string | null) => ['vehicle-classes', operatorId] as const,
}

// ✅ Fetch Vehicle Classes
export function useVehicleClasses() {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null),
        queryFn: async () => {
            const result = await getAllVehicleClasses()
            return result || []
        },
        enabled: !!activeOperator?.id, // Only fetch when we have an active operator
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    })
}

// ✅ Add Vehicle Class
export function useAddVehicleClass() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (data: { name: string; description?: string }) => {
            const result = await createVehicleClass(data)
            if (!result.success) {
                throw new Error(result.error || "Failed to add vehicle class")
            }
            return result
        },
        onMutate: async (data) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })

            const previousVehicleClasses = queryClient.getQueryData<VehicleClass[]>(QUERY_KEYS.vehicleClasses(activeOperator?.id || null))

            const optimisticVehicleClass: VehicleClass = {
                id: `temp-${Date.now()}`,
                name: data.name,
                description: data.description || null,
                position: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: "Current User",
            }

            queryClient.setQueryData<VehicleClass[]>(
                QUERY_KEYS.vehicleClasses(activeOperator?.id || null),
                (old = []) => [optimisticVehicleClass, ...old.map(item => ({ ...item, position: item.position + 1 }))]
            )

            return { previousVehicleClasses }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleClasses) {
                queryClient.setQueryData(QUERY_KEYS.vehicleClasses(activeOperator?.id || null), context.previousVehicleClasses)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle class added successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })
        },
    })
}

// ✅ Edit Vehicle Class
export function useEditVehicleClass() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: { name?: string; description?: string } }) => {
            const result = await updateVehicleClass(id, data)
            if (!result.success) {
                throw new Error(result.error || "Failed to update vehicle class")
            }
            return result
        },
        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })

            const previousVehicleClasses = queryClient.getQueryData<VehicleClass[]>(QUERY_KEYS.vehicleClasses(activeOperator?.id || null))

            queryClient.setQueryData<VehicleClass[]>(
                QUERY_KEYS.vehicleClasses(activeOperator?.id || null),
                (old = []) => old.map(item =>
                    item.id === id
                        ? { ...item, ...data, updatedAt: new Date() }
                        : item
                )
            )

            return { previousVehicleClasses }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleClasses) {
                queryClient.setQueryData(QUERY_KEYS.vehicleClasses(activeOperator?.id || null), context.previousVehicleClasses)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle class updated successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })
        },
    })
}

// ✅ Delete Vehicle Class
export function useDeleteVehicleClass() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteVehicleClass(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete vehicle class")
            }
            return result
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })

            const previousVehicleClasses = queryClient.getQueryData<VehicleClass[]>(QUERY_KEYS.vehicleClasses(activeOperator?.id || null))

            queryClient.setQueryData<VehicleClass[]>(
                QUERY_KEYS.vehicleClasses(activeOperator?.id || null),
                (old = []) => old.filter(item => item.id !== id)
            )

            return { previousVehicleClasses }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleClasses) {
                queryClient.setQueryData(QUERY_KEYS.vehicleClasses(activeOperator?.id || null), context.previousVehicleClasses)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle class deleted successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })
        },
    })
}

// ✅ Reorder Vehicle Classes
export function useReorderVehicleClasses() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (orderedItems: VehicleClass[]) => {
            const orderedIds = orderedItems.map(item => item.id)
            const result = await reorderVehicleClasses(orderedIds)
            if (!result.success) {
                throw new Error("Failed to reorder vehicle classes")
            }
            return result
        },
        onMutate: async (orderedItems) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })

            const previousVehicleClasses = queryClient.getQueryData<VehicleClass[]>(QUERY_KEYS.vehicleClasses(activeOperator?.id || null))

            queryClient.setQueryData<VehicleClass[]>(QUERY_KEYS.vehicleClasses(activeOperator?.id || null), orderedItems)

            return { previousVehicleClasses }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleClasses) {
                queryClient.setQueryData(QUERY_KEYS.vehicleClasses(activeOperator?.id || null), context.previousVehicleClasses)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle classes reordered successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleClasses(activeOperator?.id || null) })
        },
    })
} 