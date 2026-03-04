import { QueryClient } from '@tanstack/react-query';

export function createQueryClient() {
    return new QueryClient({
        defaultOptions: {
            queries: {
                staleTime: 1000 * 60 * 10, // 10 minutes (increased from 5)
                gcTime: 1000 * 60 * 20, // 20 minutes (increased from 10)
                refetchOnWindowFocus: false, // Reduce unnecessary refetches
                refetchOnReconnect: true,
                retry: 2, // Reduce retry attempts (from 3)
                retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff
                notifyOnChangeProps: ['data', 'error', 'isLoading'], // Only notify on necessary props
            },
            mutations: {
                retry: 1, // Reduce mutation retries
                retryDelay: 1000, // Faster retry for mutations
            },
        },
    });
} 