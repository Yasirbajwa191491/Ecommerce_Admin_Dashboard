"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createVehicle, deleteVehicle, getClientVehiclesData, updateVehicle, type VehicleQueryParams } from "~/server/vehicles"
import { type Vehicle, type VehicleFormValues } from "~/types/entities/vehicles"

// Query Keys
const QUERY_KEYS = {
    vehicles: ["vehicles"] as const,
    vehiclesWithParams: (params: Partial<VehicleQueryParams>) => ["vehicles", params] as const,
}

// ✅ Fetch Vehicles with Pagination
export function useVehicles(params: Partial<VehicleQueryParams> = {}) {
    return useQuery({
        queryKey: QUERY_KEYS.vehiclesWithParams(params),
        queryFn: async () => {
            try {
                const result = await getClientVehiclesData(params)
                return result || { data: [], meta: { total: 0, totalPages: 0, page: 1, limit: 50 } }
            } catch (error) {
                throw error
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            if (error.message.includes('Failed query')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    })
}

// ✅ Add Vehicle
export function useAddVehicle() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: VehicleFormValues) => {
            const vehicleData = {
                nickname: data.nickname,
                registrationNumber: data.registrationNumber,
                class: data.class,
                type: data.type,
                status: data.status,
                maxSeats: data.maxSeats ?? undefined,
                make: data.make ?? undefined,
                model: data.model ?? undefined,
                fuelType: data.fuelType ?? undefined,
                vin: data.vin ?? undefined,
            }
            const result = await createVehicle(vehicleData)
            if (!result.success) {
                throw new Error(result.error || "Failed to add vehicle")
            }
            return result
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles })
            toast.success("Vehicle added successfully")
        },
        onError: (error) => {
            toast.error(error.message)
        },
    })
}

// ✅ Edit Vehicle
export function useEditVehicle() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: VehicleFormValues }) => {
            const vehicleData = {
                ...(data.nickname && { nickname: data.nickname }),
                ...(data.registrationNumber && { registrationNumber: data.registrationNumber }),
                ...(data.class && { class: data.class }),
                ...(data.type && { type: data.type }),
                ...(data.status && { status: data.status }),
                ...(data.maxSeats !== null && data.maxSeats !== undefined && { maxSeats: data.maxSeats }),
                ...(data.make !== null && data.make !== undefined && { make: data.make }),
                ...(data.model !== null && data.model !== undefined && { model: data.model }),
                ...(data.fuelType !== null && data.fuelType !== undefined && { fuelType: data.fuelType }),
                ...(data.vin !== null && data.vin !== undefined && { vin: data.vin }),
            }
            const result = await updateVehicle(id, vehicleData)
            if (!result.success) {
                throw new Error(result.error || "Failed to update vehicle")
            }
            return result
        },
        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicles })

            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.vehicles },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.map((vehicle: Vehicle) =>
                            vehicle.id.toString() === id ? { ...vehicle, ...data } : vehicle
                        )
                    }
                }
            )
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles })
            toast.success("Vehicle updated successfully")
        },
        onError: (error) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles })
            toast.error(error.message)
        },
    })
}

// ✅ Delete Vehicle
export function useDeleteVehicle() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteVehicle(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete vehicle")
            }
            return result
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.vehicles })

            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.vehicles },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.filter((vehicle: Vehicle) => vehicle.id.toString() !== id),
                        meta: {
                            ...old.meta,
                            total: Math.max(0, old.meta.total - 1)
                        }
                    }
                }
            )
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles })
            toast.success("Vehicle deleted successfully")
        },
        onError: (error) => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles })
            toast.error(error.message)
        },
    })
} 