"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
    assignDriver,
    unassignDriver,
    assignVehicle,
    unassignVehicle,
} from "~/server/movements";
import type { Movement } from "~/types/entities/movements";

// Helper function to update movement in cache
function updateMovementInCache(
    queryClient: any,
    movementId: number,
    updater: (movement: Movement) => Movement
) {
    const safeUpdate = (movements: Movement[]) => {
        return movements.map((movement) =>
            movement.id === movementId ? { ...updater({ ...movement }) } : { ...movement }
        );
    };

    queryClient.setQueriesData({ queryKey: ['bookings'] }, (oldData: any) => {
        if (!oldData) return oldData;

        if (oldData.data?.movements) {
            return {
                ...oldData,
                data: {
                    ...oldData.data,
                    movements: safeUpdate(oldData.data.movements),
                },
            };
        }

        if (oldData.data?.journeys) {
            return {
                ...oldData,
                data: {
                    ...oldData.data,
                    journeys: oldData.data.journeys.map((journey: any) => ({
                        ...journey,
                        movements: journey.movements ? safeUpdate(journey.movements) : [],
                    })),
                },
            };
        }

        if (Array.isArray(oldData.data)) {
            return {
                ...oldData,
                data: safeUpdate(oldData.data),
            };
        }

        return oldData;
    });

    queryClient.setQueriesData({ queryKey: ['movements'] }, (oldData: any) => {
        if (!oldData) return oldData;

        if (Array.isArray(oldData.data)) {
            return {
                ...oldData,
                data: safeUpdate(oldData.data),
            };
        }

        return oldData;
    });
}


// Driver Assignment Hooks
export function useAssignDriver() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: assignDriver,
        onMutate: async ({ movementId, driverId }) => {
            // Cancel outgoing refetches
            await queryClient.cancelQueries({ queryKey: ['bookings'] });
            await queryClient.cancelQueries({ queryKey: ['movements'] });

            // Optimistically update the cache
            updateMovementInCache(queryClient, movementId, (movement) => ({
                ...movement,
                driverId,
                status: 'Assigned', // Driver assignment makes it assigned
            }));

            // Return context for rollback
            return { movementId, driverId };
        },
        onSuccess: ({ updatedMovement, newStatus }, variables) => {
            toast.success('Driver assigned successfully');

            // Update cache with server response
            if (updatedMovement) {
                updateMovementInCache(queryClient, variables.movementId, () => updatedMovement);
            }
        },
        onError: (err, variables, context) => {
            toast.error("Failed to assign driver. Please try again.");

            // Rollback optimistic update
            if (context) {
                updateMovementInCache(queryClient, context.movementId, (movement) => ({
                    ...movement,
                    driverId: null,
                    status: 'Unassigned',
                }));
            }
        },
        onSettled: () => {
            // Refetch after a delay to ensure consistency
            // setTimeout(() => {
            //     queryClient.invalidateQueries({ queryKey: ['bookings'] });
            //     queryClient.invalidateQueries({ queryKey: ['movements'] });
            // }, 100);
        },
    });
}

export function useUnassignDriver() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: unassignDriver,
        onMutate: async ({ movementId }) => {
            // Cancel outgoing refetches
            await queryClient.cancelQueries({ queryKey: ['bookings'] });
            await queryClient.cancelQueries({ queryKey: ['movements'] });

            // Store previous value for rollback
            const previousData = queryClient.getQueryData(['bookings']);

            // Optimistically update the cache
            updateMovementInCache(queryClient, movementId, (movement) => ({
                ...movement,
                driverId: null,
                status: 'Unassigned', // No driver means unassigned
            }));

            return { movementId, previousData };
        },
        onSuccess: ({ updatedMovement, newStatus }, variables) => {
            toast.success('Driver unassigned successfully');

            // Update cache with server response
            if (updatedMovement) {
                updateMovementInCache(queryClient, variables.movementId, () => updatedMovement);
            }
        },
        onError: (err, variables, context) => {
            toast.error("Failed to unassign driver. Please try again.");

            // Rollback optimistic update
            if (context?.previousData) {
                queryClient.setQueryData(['bookings'], context.previousData);
            }
        },
        onSettled: () => {
            // Refetch after a delay to ensure consistency
            setTimeout(() => {
                queryClient.invalidateQueries({ queryKey: ['bookings'] });
                queryClient.invalidateQueries({ queryKey: ['movements'] });
            }, 100);
        },
    });
}

// Vehicle Assignment Hooks
export function useAssignVehicle() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: assignVehicle,
        onMutate: async ({ movementId, vehicleId }) => {
            // Cancel outgoing refetches
            await queryClient.cancelQueries({ queryKey: ['bookings'] });
            await queryClient.cancelQueries({ queryKey: ['movements'] });

            // Optimistically update the cache (status doesn't change for vehicle)
            updateMovementInCache(queryClient, movementId, (movement) => ({
                ...movement,
                vehicleId,
                // Status remains the same since only driver affects status
            }));

            return { movementId, vehicleId };
        },
        onSuccess: ({ updatedMovement, newStatus }, variables) => {
            toast.success('Vehicle assigned successfully');

            // Update cache with server response
            if (updatedMovement) {
                updateMovementInCache(queryClient, variables.movementId, () => updatedMovement);
            }
        },
        onError: (err, variables, context) => {
            toast.error("Failed to assign vehicle. Please try again.");

            // Rollback optimistic update
            if (context) {
                updateMovementInCache(queryClient, context.movementId, (movement) => ({
                    ...movement,
                    vehicleId: null,
                }));
            }
        },
        onSettled: () => {
            // Refetch after a delay to ensure consistency
            setTimeout(() => {
                queryClient.invalidateQueries({ queryKey: ['bookings'] });
                queryClient.invalidateQueries({ queryKey: ['movements'] });
            }, 100);
        },
    });
}

export function useUnassignVehicle() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: unassignVehicle,
        onMutate: async ({ movementId }) => {
            // Cancel outgoing refetches
            await queryClient.cancelQueries({ queryKey: ['bookings'] });
            await queryClient.cancelQueries({ queryKey: ['movements'] });

            // Store previous value for rollback
            const previousData = queryClient.getQueryData(['bookings']);

            // Optimistically update the cache (status doesn't change for vehicle)
            updateMovementInCache(queryClient, movementId, (movement) => ({
                ...movement,
                vehicleId: null,
                // Status remains the same since only driver affects status
            }));

            return { movementId, previousData };
        },
        onSuccess: ({ updatedMovement, newStatus }, variables) => {
            toast.success('Vehicle unassigned successfully');

            // Update cache with server response
            if (updatedMovement) {
                updateMovementInCache(queryClient, variables.movementId, () => updatedMovement);
            }
        },
        onError: (err, variables, context) => {
            toast.error("Failed to unassign vehicle. Please try again.");

            // Rollback optimistic update
            if (context?.previousData) {
                queryClient.setQueryData(['bookings'], context.previousData);
            }
        },
        onSettled: () => {
            // Refetch after a delay to ensure consistency
            setTimeout(() => {
                queryClient.invalidateQueries({ queryKey: ['bookings'] });
                queryClient.invalidateQueries({ queryKey: ['movements'] });
            }, 100);
        },
    });
}