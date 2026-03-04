"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
    createJourneyType,
    deleteJourneyType,
    getAllJourneyTypes,
    reorderJourneyTypes,
    updateJourneyType,
} from "~/server/journey-types";
import { useActiveOperator } from "./use-auth";

// Journey Type Definition
export type JourneyType = {
    id: string;
    name: string;
    position: number;
    createdAt: Date | null;
    updatedAt: Date | null;
    createdBy: string | null;
    updatedBy?: string | null;
    deletedAt?: Date | null;
}

type ReorderJourneyTypeInput = {
    id: string;
    name: string;
    position: number;
};

const QUERY_KEYS = {
    journeyTypes: (operatorId: string | null) => ["journey-types", operatorId] as const,
};

// Fetch Journey Types
export function useJourneyTypes() {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null),
        queryFn: async () => {
            const result = await getAllJourneyTypes();
            return result || [];
        },
        enabled: !!activeOperator?.id,
        staleTime: 1000 * 60 * 5,
        gcTime: 1000 * 60 * 10,
    });
}

// Add Journey Type
export function useAddJourneyType() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (data: { name: string }) => {
            const result = await createJourneyType({ operatorId: activeOperator!.id, ...data });
            if (!result.success) throw new Error(result.error);
            return result;
        },
        onMutate: async (data) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null) });

            const previousJourneyTypes = queryClient.getQueryData<JourneyType[]>(QUERY_KEYS.journeyTypes(activeOperator?.id || null));

            const optimisticJourneyType: JourneyType = {
                id: `temp-${Date.now()}`,
                name: data.name,
                position: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: "Current User",
            };

            queryClient.setQueryData<JourneyType[]>(QUERY_KEYS.journeyTypes(activeOperator?.id || null), (old = []) => [
                optimisticJourneyType,
                ...old.map((item) => ({ ...item, position: item.position + 1 })),
            ]);

            return { previousJourneyTypes };
        },
        onError: (error, _vars, context) => {
            if (context?.previousJourneyTypes) {
                queryClient.setQueryData(QUERY_KEYS.journeyTypes(activeOperator?.id || null), context.previousJourneyTypes);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success(`Journey type added successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null) });
        },
    });
}

// Edit Journey Type
export function useEditJourneyType() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: { name?: string } }) => {
            const result = await updateJourneyType(id, data);
            if (!result.success) throw new Error(result.error);
            return result;
        },
        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({
                queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null),
            });

            const previousJourneyTypes = queryClient.getQueryData<JourneyType[]>(
                QUERY_KEYS.journeyTypes(activeOperator?.id || null)
            );

            queryClient.setQueryData<JourneyType[]>(
                QUERY_KEYS.journeyTypes(activeOperator?.id || null),
                (old = []) =>
                    old.map((item) =>
                        item.id === id ? { ...item, ...data, updatedAt: new Date() } : item
                    )
            );

            return { previousJourneyTypes };
        },
        onError: (error, _vars, context) => {
            if (context?.previousJourneyTypes) {
                queryClient.setQueryData(
                    QUERY_KEYS.journeyTypes(activeOperator?.id || null),
                    context.previousJourneyTypes
                );
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success(`Journey type updated successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null),
            });
        },
    });
}


// Delete Journey Type
export function useDeleteJourneyType() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteJourneyType(id);
            if (!result.success) throw new Error(result.error);
            return result;
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null) });

            const previousJourneyTypes = queryClient.getQueryData<JourneyType[]>(QUERY_KEYS.journeyTypes(activeOperator?.id || null));

            queryClient.setQueryData<JourneyType[]>(
                QUERY_KEYS.journeyTypes(activeOperator?.id || null),
                (old = []) => old.filter((item) => item.id !== id)
            );

            return { previousJourneyTypes };
        },
        onError: (error, _vars, context) => {
            if (context?.previousJourneyTypes) {
                queryClient.setQueryData(QUERY_KEYS.journeyTypes(activeOperator?.id || null), context.previousJourneyTypes);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success(`Journey type deleted successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null) });
        },
    });
}


// Reorder Journey Types
export function useReorderJourneyTypes() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (orderedItems: ReorderJourneyTypeInput[]) => {
            const result = await reorderJourneyTypes(
                orderedItems.map((i) => i.id)
            );
            if (!result.success) throw new Error(result.error || "Failed to reorder journey types");
            return result;
        },
        onMutate: async (orderedItems) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null) });

            const previousJourneyTypes = queryClient.getQueryData<JourneyType[]>(QUERY_KEYS.journeyTypes(activeOperator?.id || null));

            queryClient.setQueryData<JourneyType[]>(
                QUERY_KEYS.journeyTypes(activeOperator?.id || null),
                (old = []) =>
                    orderedItems.map((newItem) => {
                        const original = old.find((v) => v.id === newItem.id);
                        return {
                            ...(original ?? {
                                id: newItem.id,
                                name: newItem.name,
                                position: 0,
                                createdAt: null,
                                updatedAt: null,
                                createdBy: null,
                            }),
                            position: newItem.position,
                        };
                    })
            );

            return { previousJourneyTypes };
        },
        onError: (error, _vars, context) => {
            if (context?.previousJourneyTypes) {
                queryClient.setQueryData(QUERY_KEYS.journeyTypes(activeOperator?.id || null), context.previousJourneyTypes);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success(`Journey type reordered successfully`);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.journeyTypes(activeOperator?.id || null) });
        },
    });
}

