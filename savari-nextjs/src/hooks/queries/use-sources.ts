"use client";

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createSource, deleteSource, getAllSources, reorderSources, updateSource } from '~/server/sources';
import { useActiveOperator } from './use-auth';

// Type for source data
interface Source {
    id: string;
    name: string;
    position: number;
    createdAt: Date | null;
    updatedAt: Date | null;
    createdBy: string | null;
}

// Query Keys
const QUERY_KEYS = {
    sources: (operatorId: string | null) => ['sources', operatorId] as const,
};

// ✅ Fetch Sources
export function useSources() {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: QUERY_KEYS.sources(activeOperator?.id || null),
        queryFn: async () => {
            const result = await getAllSources();
            return result || [];
        },
        enabled: !!activeOperator?.id, // Only fetch when we have an active operator
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    });
}

// ✅ Add Source
export function useAddSource() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (data: { name: string }) => {
            const result = await createSource(data);
            if (!result.success) {
                throw new Error(result.error || 'Failed to add source');
            }
            return result;
        },
        onMutate: async (data) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });

            const previousSources = queryClient.getQueryData<Source[]>(QUERY_KEYS.sources(activeOperator?.id || null));

            const optimisticSource: Source = {
                id: `temp-${Date.now()}`,
                name: data.name,
                position: 0,
                createdAt: new Date(),
                updatedAt: new Date(),
                createdBy: 'Current User',
            };

            queryClient.setQueryData<Source[]>(
                QUERY_KEYS.sources(activeOperator?.id || null),
                (old = []) => [optimisticSource, ...old.map(item => ({ ...item, position: item.position + 1 }))]
            );

            return { previousSources };
        },
        onError: (error, variables, context) => {
            if (context?.previousSources) {
                queryClient.setQueryData(QUERY_KEYS.sources(activeOperator?.id || null), context.previousSources);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success('Source added successfully');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });
        },
    });
}

// ✅ Edit Source
export function useEditSource() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async ({ id, name }: { id: string; name: string }) => {
            const result = await updateSource(id, { name });
            if (!result.success) {
                throw new Error(result.error || 'Failed to update source');
            }
            return result;
        },
        onMutate: async ({ id, name }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });

            const previousSources = queryClient.getQueryData<Source[]>(QUERY_KEYS.sources(activeOperator?.id || null));

            queryClient.setQueryData<Source[]>(
                QUERY_KEYS.sources(activeOperator?.id || null),
                (old = []) => old.map(item =>
                    item.id === id
                        ? { ...item, name, updatedAt: new Date() }
                        : item
                )
            );

            return { previousSources };
        },
        onError: (error, variables, context) => {
            if (context?.previousSources) {
                queryClient.setQueryData(QUERY_KEYS.sources(activeOperator?.id || null), context.previousSources);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success('Source updated successfully');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });
        },
    });
}

// ✅ Delete Source
export function useDeleteSource() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (id: string) => {
            const result = await deleteSource(id);
            if (!result.success) {
                throw new Error(result.error || 'Failed to delete source');
            }
            return result;
        },
        onMutate: async (id: string) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });

            const previousSources = queryClient.getQueryData<Source[]>(QUERY_KEYS.sources(activeOperator?.id || null));

            queryClient.setQueryData<Source[]>(
                QUERY_KEYS.sources(activeOperator?.id || null),
                (old = []) => old.filter(item => item.id !== id)
            );

            return { previousSources };
        },
        onError: (error, variables, context) => {
            if (context?.previousSources) {
                queryClient.setQueryData(QUERY_KEYS.sources(activeOperator?.id || null), context.previousSources);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success('Source deleted successfully');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });
        },
    });
}

// ✅ Reorder Sources
export function useReorderSources() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (orderedItems: Source[]) => {
            const orderedIds = orderedItems.map(item => item.id);
            const result = await reorderSources(orderedIds);
            if (!result.success) {
                throw new Error('Failed to reorder sources');
            }
            return result;
        },
        onMutate: async (orderedItems) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });

            const previousSources = queryClient.getQueryData<Source[]>(QUERY_KEYS.sources(activeOperator?.id || null));

            queryClient.setQueryData<Source[]>(QUERY_KEYS.sources(activeOperator?.id || null), orderedItems);

            return { previousSources };
        },
        onError: (error, variables, context) => {
            if (context?.previousSources) {
                queryClient.setQueryData(QUERY_KEYS.sources(activeOperator?.id || null), context.previousSources);
            }
            toast.error(error.message);
        },
        onSuccess: () => {
            toast.success('Sources reordered successfully');
        },
        onSettled: () => {
            void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.sources(activeOperator?.id || null) });
        },
    });
} 