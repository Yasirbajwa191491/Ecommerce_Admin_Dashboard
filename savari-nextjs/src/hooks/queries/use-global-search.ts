import { useQuery } from "@tanstack/react-query";
import { useDebounce } from "~/hooks/useDebounce";
import { globalSearch, type GlobalSearchParams, type SearchResult } from "~/server/search";

export function useGlobalSearch(query: string, enabled: boolean = true) {
    const debouncedQuery = useDebounce(query, 300);

    return useQuery({
        queryKey: ["global-search", debouncedQuery],
        queryFn: async (): Promise<SearchResult[]> => {
            if (!debouncedQuery || debouncedQuery.length < 2) {
                return [];
            }

            const params: GlobalSearchParams = {
                query: debouncedQuery,
                limit: 20,
            };

            return globalSearch(params);
        },
        enabled: enabled && !!debouncedQuery && debouncedQuery.length >= 2,
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    });
} 