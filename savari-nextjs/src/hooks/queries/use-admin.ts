"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

// Import types from server files to ensure consistency
import type { Member } from "~/server/operators";

// Query Keys
export const ADMIN_QUERY_KEYS = {
    operators: ["admin", "operators"] as const,
    operatorMembers: (operatorId: string) => ["admin", "operators", operatorId, "members"] as const,
    dashboardStats: ["admin", "dashboard", "stats"] as const,
} as const;

// Types - Use server types for consistency
export interface AdminOperator {
    id: string;
    name: string;
    slug: string | null;
    plan: string | null; // Allow null
    createdAt: Date;
    timeZone: string;
    countryCode?: string | null;
    currency?: string | null;
    logo?: string | null;
    domain?: string | null;
}

export type AdminMember = Member; // Use the server type directly

export interface AdminDashboardStats {
    totalOperators: number;
    totalUsers: number;
    activeUsers: number;
    securityAlerts: number;
    recentActivity: {
        id: string;
        type: "info" | "success" | "warning" | "error";
        message: string;
        timestamp: Date;
    }[];
}

export interface InvitationData {
    email: string;
    role: "admin" | "member" | "owner";
    operatorId: string;
}

export interface OperatorFormData {
    nsme: string;
    slug: string;
    domain?: string;
    logo?: string;
    createdAt?: string;
    countryCode?: string;
    currency?: string;
    timeZone?: string;
}

// Admin Operators Hook
export function useAdminOperators() {
    return useQuery({
        queryKey: ADMIN_QUERY_KEYS.operators,
        queryFn: async (): Promise<AdminOperator[]> => {
            const { getAllOperators } = await import("~/server/operators");
            const operators = await getAllOperators();

            // Transform to match AdminOperator interface
            return operators.map(op => ({
                ...op,
                plan: op.plan || "free", // Ensure plan is never null for display
            }));
        },
        staleTime: 1000 * 60 * 2, // 2 minutes
        gcTime: 1000 * 60 * 5, // 5 minutes
    });
}

// Operator Members Hook
export function useOperatorMembers(operatorId: string) {
    return useQuery({
        queryKey: ADMIN_QUERY_KEYS.operatorMembers(operatorId),
        queryFn: async (): Promise<AdminMember[]> => {
            const { getOperatorMembers } = await import("~/server/operators");
            return await getOperatorMembers(operatorId);
        },
        enabled: !!operatorId,
        staleTime: 1000 * 60 * 1, // 1 minute
        gcTime: 1000 * 60 * 3, // 3 minutes
    });
}

// Dashboard Stats Hook
export function useAdminDashboardStats() {
    return useQuery({
        queryKey: ADMIN_QUERY_KEYS.dashboardStats,
        queryFn: async (): Promise<AdminDashboardStats> => {
            try {
                const adminModule = await import("~/server/admin");
                return await adminModule.getAdminDashboardStats();
            } catch (error) {
                // Fallback mock data if server function is not available
                return {
                    totalOperators: 0,
                    totalUsers: 0,
                    activeUsers: 0,
                    securityAlerts: 0,
                    recentActivity: [],
                };
            }
        },
        staleTime: 1000 * 60 * 1, // 1 minute
        gcTime: 1000 * 60 * 3, // 3 minutes
        refetchInterval: 1000 * 60 * 2, // Auto-refresh every 2 minutes
    });
}

// Create Operator Mutation
export function useCreateOperator() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: OperatorFormData) => {
            const { createOperator } = await import("~/server/operators");
            return await createOperator(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.operators });
            queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboardStats });
            toast.success("Operator created successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to create operator");
        },
    });
}

// Update Operator Mutation
export function useUpdateOperator() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, ...data }: OperatorFormData & { id: string }) => {
            const { updateOperator } = await import("~/server/operators");
            return await updateOperator(id, data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.operators });
            toast.success("Operator updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update operator");
        },
    });
}

// Delete Operator Mutation
export function useDeleteOperator() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (operatorId: string) => {
            const { deleteOperator } = await import("~/server/operators");
            return await deleteOperator(operatorId);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.operators });
            queryClient.invalidateQueries({ queryKey: ADMIN_QUERY_KEYS.dashboardStats });
            toast.success("Operator deleted successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to delete operator");
        },
    });
}

// Invite Member Mutation
export function useInviteMember() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: InvitationData) => {
            const { inviteMember } = await import("~/server/invitations");
            return await inviteMember(data.email, data.role, data.operatorId);
        },
        onSuccess: (data, variables) => {
            queryClient.invalidateQueries({
                queryKey: ADMIN_QUERY_KEYS.operatorMembers(variables.operatorId)
            });
            toast.success("Invitation sent successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to send invitation");
        },
    });
}

// Admin Auth Check Hook
export function useAdminAuth() {
    return useQuery({
        queryKey: ["admin", "auth-check"],
        queryFn: async (): Promise<{ isAdmin: boolean; user: any }> => {
            try {
                // Use auth client instead of server function to avoid headers issue
                const { authClient } = await import("~/lib/auth/auth-client");
                const session = await authClient.getSession();

                if (!session.data?.user) {
                    return { isAdmin: false, user: null };
                }

                // Check user role by calling server function without headers dependency
                const { getUserRole } = await import("~/server/users");
                const roleResult = await getUserRole();

                return {
                    isAdmin: roleResult.role === "savari_admin",
                    user: session.data.user
                };
            } catch (error) {
                return { isAdmin: false, user: null };
            }
        },
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
        retry: false, // Don't retry auth failures
    });
} 