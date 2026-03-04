"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
    createVehicleType,
    deleteVehicleType,
    getAllVehicleTypes,
    reorderVehicleTypes,
    updateVehicleType
} from "~/server/vehicle-types"
import { useActiveOperator } from './use-auth'

// Type for vehicle type data
export type VehicleType = {
    id: string
    name: string
    description?: string | null
    position: number
    createdAt: Date | null
    updatedAt: Date | null
    createdBy: string | null
}
type ReorderVehicleTypeInput = {
    id: string;
    name: string;
    position: number;
};

// Query Keys
const QUERY_KEYS = {
    vehicleTypes: (operatorId: string | null) => ['vehicle-types', operatorId] as const,
}

// ✅ Fetch Vehicle Types
export function useVehicleTypes() {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null),
        queryFn: async () => {
            const result = await getAllVehicleTypes()
            return result || []
        },
        enabled: !!activeOperator?.id, // Only fetch when we have an active operator
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    })
}

// ✅ Add Vehicle Type
export function useAddVehicleType() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (data: { name: string; description?: string }) => {
            const result = await createVehicleType(data)
            if (!result.success) {
                throw new Error(result.error || "Failed to add vehicle type")
            }
            return result
        },
        onMutate: async (data) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) })

            const previousVehicleTypes = queryClient.getQueryData<VehicleType[]>(QUERY_KEYS.vehicleTypes(activeOperator?.id || null))

            const optimisticVehicleType: VehicleType = {
                id: `temp-${Date.now()}`,
                name: data.name,
                description: data.description || null,
                position: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: "Current User",
            }

            queryClient.setQueryData<VehicleType[]>(
                QUERY_KEYS.vehicleTypes(activeOperator?.id || null),
                (old = []) => [optimisticVehicleType, ...old.map(item => ({ ...item, position: item.position + 1 }))]
            )

            return { previousVehicleTypes }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleTypes) {
                queryClient.setQueryData(QUERY_KEYS.vehicleTypes(activeOperator?.id || null), context.previousVehicleTypes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle type added successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) })
        },
    })
}

// ✅ Edit Vehicle Type
export function useEditVehicleType() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: { name?: string; description?: string } }) => {
            const result = await updateVehicleType(id, data)
            if (!result.success) {
                throw new Error(result.error || "Failed to update vehicle type")
            }
            return result
        },
        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) })

            const previousVehicleTypes = queryClient.getQueryData<VehicleType[]>(QUERY_KEYS.vehicleTypes(activeOperator?.id || null))

            queryClient.setQueryData<VehicleType[]>(
                QUERY_KEYS.vehicleTypes(activeOperator?.id || null),
                (old = []) => old.map(item =>
                    item.id === id
                        ? { ...item, ...data, updatedAt: new Date() }
                        : item
                )
            )

            return { previousVehicleTypes }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleTypes) {
                queryClient.setQueryData(QUERY_KEYS.vehicleTypes(activeOperator?.id || null), context.previousVehicleTypes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle type updated successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) })
        },
    })
}

// ✅ Delete Vehicle Type
export function useDeleteVehicleType() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteVehicleType(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete vehicle type")
            }
            return result
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) })

            const previousVehicleTypes = queryClient.getQueryData<VehicleType[]>(QUERY_KEYS.vehicleTypes(activeOperator?.id || null))

            queryClient.setQueryData<VehicleType[]>(
                QUERY_KEYS.vehicleTypes(activeOperator?.id || null),
                (old = []) => old.filter(item => item.id !== id)
            )

            return { previousVehicleTypes }
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleTypes) {
                queryClient.setQueryData(QUERY_KEYS.vehicleTypes(activeOperator?.id || null), context.previousVehicleTypes)
            }
            toast.error(error.message)
        },
        onSuccess: () => {
            toast.success("Vehicle type deleted successfully")
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) })
        },
    })
}

// ✅ Reorder Vehicle Types
export function useReorderVehicleTypes() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (orderedItems: ReorderVehicleTypeInput[]) => {
            const orderedIds = orderedItems.map(item => item.id);
            const result = await reorderVehicleTypes(orderedIds);
            if (!result.success) {
                throw new Error("Failed to reorder vehicle types");
            }
            return result;
        },
        onMutate: async (orderedItems) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) });

            const previousVehicleTypes = queryClient.getQueryData<VehicleType[]>(QUERY_KEYS.vehicleTypes(activeOperator?.id || null));

            queryClient.setQueryData<VehicleType[]>(
                QUERY_KEYS.vehicleTypes(activeOperator?.id || null),
                (old = []) =>
                    orderedItems.map((newItem) => {
                        const original = old.find((v) => v.id === newItem.id);
                        return {
                            ...original!,
                            position: newItem.position,
                        };
                    })
            );

            return { previousVehicleTypes };
        },
        onError: (error, variables, context) => {
            if (context?.previousVehicleTypes) {
                queryClient.setQueryData(QUERY_KEYS.vehicleTypes(activeOperator?.id || null), context.previousVehicleTypes);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success("Vehicle types reordered successfully");
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicleTypes(activeOperator?.id || null) });
        },
    });
}
