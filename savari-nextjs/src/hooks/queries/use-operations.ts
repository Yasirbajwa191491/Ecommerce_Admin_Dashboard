"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
    acceptMovementsByIds, assignMovementToDriverAndVehicle,
    bulkAllocateDriverAndVehicle,
    bulkUnAllocateDriverAndVehicle,
    dispatchMovementsByIds, getJobMovementsSummary,
    markAsComplete, markAsIncomplete,
    resetMovements, unassignMovement
} from "~/server/operations";
import type { JobMovementsSummary, MovementSummary } from "~/types/entities/operations";

interface BulkAssignPayload {
    movementIds: number[];
    driverId?: string;
    vehicleId?: string;
}

interface BulkUnassignPayload {
    movementIds: number[];
    type: "driver" | "vehicle" | "both";
}
export function useJobMovementsSummary({
    page = 1,
    limit = 10,
    search = "",
    selectedDate,
    statuses = ['Confirmed'],
}: { page?: number; limit?: number; search?: string; selectedDate?: Date | undefined; statuses?: ("Confirmed" | "New" | "Provisional" | "Cancelled")[]; }) {
    // Use the Date object directly for query key, but convert to string for serialization
    const dateKey = selectedDate ? selectedDate.toISOString() : null;

    return useQuery({
        queryKey: ["dashboard", "job-movements-summary", page, limit, search, dateKey, statuses],
        queryFn: async () => {
            try {
                console.log("selected date in use job movements summary is ", selectedDate);
                const result = await getJobMovementsSummary({ page, limit, search, selectedDate, statuses });
                return result;
            } catch (error) {
                throw error;
            }
        },
        enabled: true, // Always enabled
        staleTime: 1000 * 30,
        gcTime: 1000 * 60 * 5,
        retry: (failureCount, error) => {
            if (error instanceof Error) {
                const msg = error.message.toLowerCase();
                return !(msg.includes("unauthorized") || msg.includes("operator") || msg.includes("authentication"));
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
        // Add timeout to prevent stuck queries
        networkMode: 'always',
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    });
}

export function useAssignMovement() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({
            movementId,
            driverId,
            vehicleId,
            notes,
        }: {
            movementId: number;
            driverId?: string;
            vehicleId?: string;
            notes?: string;

        }) => {
            const response = await assignMovementToDriverAndVehicle(
                movementId,
                driverId,
                vehicleId,
                notes
            );

            if (!response.success) {
                throw new Error(response.message);
            }

            return {
                movementId,
                driverId,
                vehicleId,
                notes,
                message: response.message,
                status: response.status,
                driver: response.driver,
                vehicle: response.vehicle,
                jobMovements: response.jobMovements
            };
        },

        onSuccess: ({ movementId, driverId, vehicleId, notes, message, status, driver, vehicle, jobMovements }) => {
            toast.success(message);

            // Use the server response data to update the cache more accurately
            queryClient.setQueriesData(
                { queryKey: ["dashboard", "job-movements-summary"] },
                (oldData: { data: JobMovementsSummary[] } | undefined) => {
                    if (!oldData?.data) return oldData;

                    const newData = JSON.parse(JSON.stringify(oldData));

                    // If we have jobMovements from server, use that data
                    if (jobMovements && jobMovements.length > 0) {
                        // Find the job that contains this movement and update all its movements
                        for (const job of newData.data) {
                            for (const journey of job.journeys) {
                                const movementIndex = journey.movements.findIndex((m: MovementSummary) => m.id === movementId);
                                if (movementIndex !== -1) {
                                    // Replace all movements for this job with server data
                                    const updatedMovements = jobMovements.map((serverMovement: any) => {
                                        const existingMovement = journey.movements.find((m: MovementSummary) => m.id === serverMovement.id);
                                        return {
                                            ...existingMovement,
                                            ...serverMovement,
                                            // Ensure driver and vehicle arrays are properly formatted
                                            driver: serverMovement.driver || [],
                                            vehicle: serverMovement.vehicle || [],
                                            status: serverMovement.status,
                                        };
                                    });

                                    // Update only the movements that exist in jobMovements
                                    journey.movements = journey.movements.map((movement: MovementSummary) => {
                                        const updatedMovement = updatedMovements.find(um => um.id === movement.id);
                                        return updatedMovement || movement;
                                    });

                                    return newData;
                                }
                            }
                        }
                    } else {
                        // Fallback to manual update if no jobMovements from server
                        let movementUpdated = false;
                        for (const job of newData.data) {
                            for (const journey of job.journeys) {
                                const movementToUpdate = journey.movements.find(
                                    (m: MovementSummary) => m.id === movementId
                                );

                                if (movementToUpdate) {
                                    movementUpdated = true;

                                    // Update status from server response
                                    if (status) {
                                        movementToUpdate.status = status;
                                    }

                                    // Update driver
                                    if (driverId && driver) {
                                        const alreadyExists = movementToUpdate.driver.some(
                                            (d: { id: string }) => d.id === driverId
                                        );
                                        if (!alreadyExists) {
                                            movementToUpdate.driver.push({
                                                id: driver.id,
                                                firstName: driver.firstName,
                                                lastName: driver.lastName,
                                                notes: notes || "",
                                            });
                                        }
                                    }

                                    // Update vehicle
                                    if (vehicleId && vehicle) {
                                        movementToUpdate.vehicle = [{
                                            id: vehicle.id,
                                            registrationNumber: vehicle.registrationNumber,
                                        }];
                                    }
                                }
                            }
                        }
                    }

                    return newData;
                }
            );

            // Invalidate queries to ensure fresh data
            queryClient.invalidateQueries({ queryKey: ["dashboard", "job-movements-summary"], exact: false });
        },

        onError: (error: Error) => {
            toast.error(`Error: ${error.message}`);
        },
    });
}

export function useUnassignMovement() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (variables: {
            movementId: number;
            options: { driverId?: string; vehicleId?: string };
        }) => {
            const response = await unassignMovement(variables.movementId, variables.options);
            if (!response.success) {
                throw new Error(response.message);
            }
            return {
                ...variables,
                jobMovements: response.jobMovements
            };
        },

        onSuccess: ({ movementId, options, jobMovements }) => {
            // Show toast only if driver was unassigned
            if (options.driverId) {
                toast.success("Movement has been unassigned successfully.");
            }

            queryClient.setQueriesData(
                { queryKey: ["dashboard", "job-movements-summary"] },
                (oldData: { data: JobMovementsSummary[] } | undefined) => {
                    if (!oldData?.data) {
                        return oldData;
                    }

                    const newData = JSON.parse(JSON.stringify(oldData));

                    // If we have jobMovements from server, use that data
                    if (jobMovements && jobMovements.length > 0) {
                        // Find the job that contains this movement and update all its movements
                        for (const job of newData.data) {
                            for (const journey of job.journeys) {
                                const movementIndex = journey.movements.findIndex((m: MovementSummary) => m.id === movementId);
                                if (movementIndex !== -1) {
                                    // Update movements with server data
                                    const updatedMovements = jobMovements.map((serverMovement: any) => {
                                        const existingMovement = journey.movements.find((m: MovementSummary) => m.id === serverMovement.id);
                                        return {
                                            ...existingMovement,
                                            ...serverMovement,
                                            // Ensure driver and vehicle arrays are properly formatted
                                            driver: serverMovement.driver || [],
                                            vehicle: serverMovement.vehicle || [],
                                            status: serverMovement.status
                                        };
                                    });

                                    // Update only the movements that exist in jobMovements
                                    journey.movements = journey.movements.map((movement: MovementSummary) => {
                                        const updatedMovement = updatedMovements.find(um => um.id === movement.id);
                                        return updatedMovement || movement;
                                    });

                                    return newData;
                                }
                            }
                        }
                    } else {
                        // Fallback to manual update if no jobMovements from server
                        let movementUpdated = false;
                        for (const job of newData.data) {
                            for (const journey of job.journeys) {
                                const movementToUpdate = journey.movements.find(
                                    (m: MovementSummary) => m.id === movementId
                                );

                                if (movementToUpdate) {
                                    movementUpdated = true;
                                    // Update the status to 'Unassigned'
                                    movementToUpdate.status = 'Unassigned';

                                    // If a driver was unassigned, remove them from the driver array
                                    if (options.driverId) {
                                        movementToUpdate.driver = movementToUpdate.driver.filter(
                                            (d: { id: string }) => d.id !== options.driverId
                                        );
                                    }

                                    // If a vehicle was unassigned, clear the vehicle array
                                    if (options.vehicleId) {
                                        movementToUpdate.vehicle = [];
                                    }
                                }
                            }
                        }
                    }

                    return newData;
                }
            );

            // Invalidate queries to ensure fresh data
            queryClient.invalidateQueries({ queryKey: ["dashboard", "job-movements-summary"], exact: false });
        },

        onError: (error: Error) => {
            toast.error(`Error: ${error.message}`);
        },
    });
}

export function useDispatchMovements() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (movementIds: number[]) => {
            return await dispatchMovementsByIds(movementIds);
        },
        onSuccess: (response) => {
            if (response.success) {
                toast.success(response.message || "Movements dispatched successfully.");
                // Invalidate the query to refresh data
                queryClient.invalidateQueries({
                    queryKey: ["dashboard", "job-movements-summary"],
                });
            } else {
                toast.error(response.message || "Failed to dispatch movements.");
            }
        },
        onError: (error: unknown) => {
            toast.error(
                `Failed to dispatch movements: ${error instanceof Error ? error.message : String(error)
                }`
            );
        },
    });
}

export function useAcceptMovements() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (movementIds: number[]) => {
            return await acceptMovementsByIds(movementIds);
        },
        onSuccess: (response) => {
            if (response.success) {
                toast.success(response.message || "Movements accepted successfully.");
                // Invalidate the query to refresh data
                queryClient.invalidateQueries({
                    queryKey: ["dashboard", "job-movements-summary"],
                });
            } else {
                toast.error(response.message || "Failed to accept movements.");
            }
        },
        onError: (error: unknown) => {
            toast.error(
                `Failed to accept movements: ${error instanceof Error ? error.message : String(error)
                }`
            );
        },
    });
}

export function useMarkAsComplete() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (movementIds: number[]) => {
            return await markAsComplete(movementIds);
        },
        onSuccess: (response) => {
            if (response.success) {
                toast.success(response.message || "Movements set to Completed succesfully");
                queryClient.invalidateQueries({
                    queryKey: ["dashboard", "job-movements-summary"]
                })
            }
            else {
                toast.error(response.message || "Failed to Complete movements.");
            }
        },
        onError: (error: unknown) => {
            toast.error(`Failed to Complete movements: ${error instanceof Error ? error.message : String(error)
                }`)
        }
    })
}

export function useMarkAsIncomplete() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async (movementIds: number[]) => {
            return await markAsIncomplete(movementIds);
        },
        onSuccess: (response) => {
            if (response.success) {
                toast.success(response.message || "Movements set to Incompleted succesfully");
                queryClient.invalidateQueries({
                    queryKey: ["dashboard", "job-movements-summary"],
                })
            }
            else {
                toast.error(response.message || "Failed to Incomplete movements.");
            }
        },
        onError: (error: unknown) => {
            toast.error(`Failed to Incomplete movements: ${error instanceof Error ? error.message : String(error)
                }`)
        }
    })
}

export function useResetMovements() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (movementIds: number[]) => {
            return await resetMovements(movementIds);
        },
        onSuccess: (response) => {
            if (response.success) {
                // Don't show toast here - let the calling component handle it
                // to avoid duplicate toasts

                // Invalidate the query to refresh data from server
                queryClient.invalidateQueries({
                    queryKey: ["dashboard", "job-movements-summary"],
                });

                // Also update the cache optimistically if we have the data
                queryClient.setQueriesData(
                    { queryKey: ["dashboard", "job-movements-summary"] },
                    (oldData: { data: JobMovementsSummary[] } | undefined) => {
                        if (!oldData?.data || !response.updated) return oldData;

                        const newData = JSON.parse(JSON.stringify(oldData));

                        // Update movements that were reset
                        for (const job of newData.data) {
                            for (const journey of job.journeys) {
                                journey.movements = journey.movements.map((movement: MovementSummary) => {
                                    // Reset movements will have their status changed to "Unassigned"
                                    // and driver/vehicle cleared
                                    return {
                                        ...movement,
                                        status: movement.status === "Assigned" ? "Unassigned" : movement.status,
                                        driver: movement.status === "Assigned" ? [] : movement.driver,
                                        vehicle: movement.status === "Assigned" ? [] : movement.vehicle,
                                    };
                                });
                            }
                        }

                        return newData;
                    }
                );
            } else {
                toast.error(response.message || "Failed to reset movements.");
            }
        },
        onError: (error: unknown) => {
            console.error(error);
            toast.error(
                `Failed to reset movements: ${error instanceof Error ? error.message : String(error)}`
            );
        },
    });
}

export function useBulkAssignMovements(onSuccess?: () => void) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: BulkAssignPayload) => {
            const response = await bulkAllocateDriverAndVehicle(payload);
            if (!response.success) {
                throw new Error(response.message);
            }
            return response;
        },
        onSuccess: (response) => {
            // Success toast is handled in the component
            onSuccess?.();

            // Invalidate queries to refresh data
            queryClient.invalidateQueries({
                queryKey: ["dashboard", "job-movements-summary"],
                exact: false
            });
        },
        onError: (error: Error) => {
            // Error toast is handled in the component
            console.error("Bulk assignment error:", error);
        },
    });
}

export function useBulkUnassignMovements(onSuccess?: () => void) {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: BulkUnassignPayload) => {
            const response = await bulkUnAllocateDriverAndVehicle(payload);
            if (!response.success) {
                throw new Error(response.message);
            }
            return response;
        },
        onSuccess: (response) => {
            toast.success(response.message || "Movements unassigned successfully.");
            onSuccess?.();

            // Invalidate queries to refresh data
            queryClient.invalidateQueries({
                queryKey: ["dashboard", "job-movements-summary"],
                exact: false
            });
        },
        onError: (error: Error) => {
            toast.error(`Failed to unassign movements: ${error.message}`);
        },
    });
}

