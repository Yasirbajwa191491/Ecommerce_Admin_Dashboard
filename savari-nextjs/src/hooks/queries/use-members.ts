"use client"

import { useQuery } from "@tanstack/react-query";
import { type Member } from "~/types/entities/user-management";
import { useActiveOperator } from "./use-auth";

// Query Keys
const QUERY_KEYS = {
    members: (operatorId: string | null | undefined, params?: { status?: string, search?: string }) =>
        ["members", operatorId, params?.status, params?.search] as const,
}

// Use the Member type from the user-management.ts file
export type { Member };

// Get Members Hook
export function useMembers(params?: { status?: string, search?: string }) {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.members(activeOperator?.id, params),
        queryFn: async () => {
            if (!activeOperator?.id) {
                throw new Error("No active operator selected")
            }

            const { getOperatorMembers } = await import("~/server/operators")
            const members = await getOperatorMembers(activeOperator.id)

            // Client-side filtering based on params
            let filteredMembers = members || [];

            if (params?.status) {
                // Convert status to match the format in the data
                const statusMap: Record<string, string> = {
                    "active": "active",
                    "inactive": "inactive",
                    "pending": "pending"
                };
                const targetStatus = statusMap[params.status.toLowerCase()] || params.status;

                filteredMembers = filteredMembers.filter(member => {
                    // Check the member status from the database
                    const memberStatus = member.status?.toLowerCase() || 'active';
                    return memberStatus === targetStatus.toLowerCase();
                });
            }

            if (params?.search) {
                const searchLower = params.search.toLowerCase();
                filteredMembers = filteredMembers.filter(member =>
                    member.name?.toLowerCase().includes(searchLower) ||
                    member.email?.toLowerCase().includes(searchLower)
                );
            }

            return filteredMembers;
        },
        enabled: !!activeOperator?.id,
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
        refetchOnWindowFocus: false, // Prevent refetching on window focus
        refetchOnMount: true, // Only fetch once on initial mount
    })
} 