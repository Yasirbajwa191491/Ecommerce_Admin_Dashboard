
"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { createDriver, deleteDriver, getClientDriversData, sendDriverPinEmail, updateDriver, updateDriverPin, type DriverQueryParams } from "~/server/drivers"
import { type Driver, type DriverFormValues } from "~/types/entities/drivers"

// Query Keys
const QUERY_KEYS = {
    drivers: ["drivers"] as const,
    driversWithParams: (params: Partial<DriverQueryParams>) => ["drivers", params] as const,
}

// ✅ Fetch Drivers with Pagination
export function useDrivers(params: Partial<DriverQueryParams> = {}) {
    return useQuery({
        queryKey: QUERY_KEYS.driversWithParams(params),
        queryFn: async () => {
            try {
                const result = await getClientDriversData(params)
                return result || { data: [], meta: { total: 0, totalPages: 0, page: 1, limit: 50 } }
            } catch (error) {
                throw error
            }
        },
        staleTime: 1000 * 30, // 30 seconds (shorter stale time)
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on server errors that aren't temporary
            if (error.message.includes('Failed query')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false, // Prevent automatic refetch on focus
        refetchOnMount: true, // Always refetch on mount
    })
}

// ✅ Add Driver
export function useAddDriver() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: DriverFormValues) => {
            const result = await createDriver({
                firstName: data.firstName,
                lastName: data.lastName || "",
                phoneNumber: data.phoneNumber || "",
                email: data.email,
                addressLine1: data.addressLine1 || "",
                addressLine2: data.addressLine2 || "",
                city: data.city || "",
                postcode: data.postcode || "",
                country: data.country || "",
                status: data.status,
                pin: data.pin
            })
            if (!result.success) {
                throw new Error(result.error || "Failed to add driver")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate all driver queries to refresh the data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.drivers })
            toast.success("Driver added successfully")
        },
        onError: (error) => {
            toast.error(error.message)
        },
    })
}
export function useSendDriverPinEmail() {
    return useMutation({
        mutationFn: async ({
            driver,
            pin
        }: {
            driver: { firstName: string; email: string; status: string };
            pin: string;
        }) => {
            const result = await sendDriverPinEmail(driver, pin)
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to send PIN email")
            }
            return result
        },
        onSuccess: () => {
            toast.success("Driver PIN email sent successfully")
        },
        onError: (error) => {
            toast.error(error.message)
        },
    })
}

// ✅ Edit Driver
export function useEditDriver() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: DriverFormValues }) => {
            const result = await updateDriver(id, data)
            if (!result.success) {
                throw new Error(result.error || "Failed to update driver")
            }
            return result
        },
        onMutate: async ({ id, data }) => {
            // Cancel any outgoing refetches
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.drivers })

            // Optimistically update all driver queries
            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.drivers },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.map((driver: Driver) =>
                            driver.id.toString() === id ? { ...driver, ...data } : driver
                        )
                    }
                }
            )
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.drivers })
            toast.success("Driver updated successfully")
        },
        onError: (error) => {
            // Invalidate to refetch fresh data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.drivers })
            toast.error(error.message)
        },
    })
}

// ✅ Update Only Driver PIN
export function useUpdateDriverPin() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, newPin }: { id: string; newPin: string }) => {
            const result = await updateDriverPin(id, newPin);
            if (!result.success) {
                throw new Error(result.error || "Failed to update driver PIN");
            }
            return result;
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.drivers });
            toast.success("Driver PIN updated successfully. Email has been sent to the driver.");
        },
        onError: (error) => {
            toast.error(error.message);
        },
    });
}

// ✅ Delete Driver
export function useDeleteDriver() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteDriver(id)
            if (!result.success) {
                throw new Error(result.error || "Failed to delete driver")
            }
            return result
        },
        onMutate: async (id: string) => {
            // Cancel any outgoing refetches
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.drivers })

            // Optimistically remove the driver from all queries
            queryClient.setQueriesData(
                { queryKey: QUERY_KEYS.drivers },
                (old: any) => {
                    if (!old?.data) return old
                    return {
                        ...old,
                        data: old.data.filter((driver: Driver) => driver.id.toString() !== id),
                        meta: {
                            ...old.meta,
                            total: Math.max(0, old.meta.total - 1)
                        }
                    }
                }
            )
        },
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.drivers })
            toast.success("Driver deleted successfully")
        },
        onError: (error) => {
            // Invalidate to refetch fresh data
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.drivers })
            toast.error(error.message)
        },
    })
}