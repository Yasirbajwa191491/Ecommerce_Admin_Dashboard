"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { getInvitationsByOperator, inviteMember } from "~/server/invitations"
import { useActiveOperator } from "./use-auth"




// Query Keys
const QUERY_KEYS = {
    members: (operatorId: string | null | undefined) => ["members", operatorId] as const,
    invitations: (operatorId: string | null | undefined, params?: { status?: string, search?: string }) =>
        ["invitations", operatorId, params?.status, params?.search] as const
}

// Types
export interface InvitationData {
    email: string
    role: string
    operatorId: string
}

export interface Invitation {
    id: string
    operatorId: string
    email: string
    role: string | null
    status: string
    expiresAt: Date
    inviterId: string
    createdAt: Date | null
    updatedAt: Date | null
    inviter?: {
        id: string
        name: string | null
        email: string
    }
}

// Send Invitation Hook
export function useSendInvitation() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (data: { email: string; role: string }) => {
            if (!activeOperator?.id) {
                throw new Error("No active operator selected")
            }

            const result = await inviteMember(data.email, data.role, activeOperator.id)
            if (!result.success) {
                throw new Error(result.error || "Failed to send invitation")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate both members and invitations lists
            if (activeOperator?.id) {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.members(activeOperator.id) })
                queryClient.invalidateQueries({
                    queryKey: QUERY_KEYS.invitations(activeOperator.id)
                })
            }
            toast.success("Invitation sent successfully")
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to send invitation")
        }
    })
}

// Get Invitations Hook
export function useInvitations(params?: { status?: string, search?: string }) {
    const activeOperator = useActiveOperator()

    return useQuery({
        queryKey: QUERY_KEYS.invitations(activeOperator?.id, params),
        queryFn: async () => {
            if (!activeOperator?.id) {
                throw new Error("No active operator selected")
            }

            const result = await getInvitationsByOperator(activeOperator.id)
            if (!result.success) {
                throw new Error(result.error || "Failed to fetch invitations")
            }

            // Client-side filtering based on params
            let filteredData = result.data || [];

            if (params?.status) {
                filteredData = filteredData.filter(invite =>
                    invite.status.toLowerCase() === params.status?.toLowerCase()
                );
            }

            if (params?.search) {
                const searchLower = params.search.toLowerCase();
                filteredData = filteredData.filter(invite =>
                    invite.email.toLowerCase().includes(searchLower) ||
                    invite.inviter?.name?.toLowerCase().includes(searchLower)
                );
            }

            return filteredData;
        },
        enabled: !!activeOperator?.id,
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
        refetchOnWindowFocus: false, // Prevent refetching on window focus
        refetchOnMount: true, // Only fetch once on initial mount
    })
}

// Manually Activate Invitation Hook
export function useManuallyActivateInvitation() {
    const queryClient = useQueryClient()
    const activeOperator = useActiveOperator()

    return useMutation({
        mutationFn: async (data: {
            invitationId: string
            firstName: string
            lastName: string
            password: string
            role?: string
            status?: string
        }) => {
            const { manuallyActivateInvitation } = await import("~/server/invitations")
            const result = await manuallyActivateInvitation(
                data.invitationId,
                data.firstName,
                data.lastName,
                data.password,
                data.role,
                data.status
            )

            if (!result.success) {
                throw new Error(result.error || "Failed to activate invitation")
            }

            return result
        },
        onSuccess: () => {
            // Invalidate both members and invitations lists
            if (activeOperator?.id) {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.members(activeOperator.id) })
                queryClient.invalidateQueries({
                    queryKey: QUERY_KEYS.invitations(activeOperator.id)
                })
            }
            toast.success("User account created successfully")
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to create user account")
        }
    })
}