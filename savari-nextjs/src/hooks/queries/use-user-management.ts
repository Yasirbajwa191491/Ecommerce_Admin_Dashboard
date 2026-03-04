"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { updateMemberRole, updateUserName, updateUserPassword } from "~/server/users";
import {
    type UpdateNameData,
    type UpdateOperatorsData,
    type UpdatePasswordData,
} from "~/types/entities/user-management";
import { useActiveOperator } from "./use-auth";

// Query Keys
const QUERY_KEYS = {
    members: (operatorId: string | null | undefined) => ["members", operatorId] as const,
};

// Types
export interface UpdateStatusData {
    userId: string;
    status: string;
    operatorId: string;
}

export interface UpdateRoleData {
    userId: string;
    role: string;
    operatorId: string;
}

// Update User Name Hook
export function useUpdateUserName() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (data: UpdateNameData) => {
            const result = await updateUserName(data.userId, data.firstName, data.lastName);
            if (!result.success) {
                throw new Error(result.message || "Failed to update user name");
            }
            return result;
        },
        onSuccess: () => {
            // Invalidate members query to refresh data
            if (activeOperator?.id) {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.members(activeOperator.id) });
            }
            toast.success("User name updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update user name");
        }
    });
}

// Update User Password Hook
export function useUpdateUserPassword() {
    return useMutation({
        mutationFn: async (data: UpdatePasswordData) => {
            const result = await updateUserPassword(data.userId, data.password);
            if (!result.success) {
                throw new Error(result.message || "Failed to update password");
            }
            return result;
        },
        onSuccess: () => {
            toast.success("Password updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update password");
        }
    });
}

// Update User Role Hook
export function useUpdateUserRole() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (data: UpdateRoleData) => {
            if (!activeOperator?.id && !data.operatorId) {
                throw new Error("No operator ID provided");
            }

            const operatorId = data.operatorId || activeOperator?.id;

            // Validate role is one of the allowed values
            const validRoles = ["admin", "member", "owner", "driver"] as const;
            if (!validRoles.includes(data.role as any)) {
                throw new Error("Invalid role specified");
            }

            // Now we can safely cast since we've validated
            const validRole = data.role as "admin" | "member" | "owner" | "driver";

            const result = await updateMemberRole(
                data.userId,
                operatorId as string,
                validRole
            );

            if (!result.success) {
                throw new Error(result.message || "Failed to update user role");
            }
            return result;
        },
        onSuccess: () => {
            // Invalidate members query to refresh data
            if (activeOperator?.id) {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.members(activeOperator.id) });
            }
            toast.success("User role updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update user role");
        }
    });
}

// Update User Operators Hook
export function useUpdateUserOperators() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (data: UpdateOperatorsData) => {
            const { updateUserOperators } = await import("~/server/users");
            const result = await updateUserOperators(data.userId, data.operatorIds);
            if (!result.success) {
                throw new Error(result.message || "Failed to update user operators");
            }
            return result;
        },
        onSuccess: () => {
            // Invalidate members query to refresh data
            if (activeOperator?.id) {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.members(activeOperator.id) });
            }
            toast.success("User operators updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update user operators");
        }
    });
}

// Update User Status Hook
export function useUpdateUserStatus() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (data: UpdateStatusData) => {
            if (!activeOperator?.id && !data.operatorId) {
                throw new Error("No operator ID provided");
            }

            const operatorId = data.operatorId || activeOperator?.id;
            const { updateMemberStatus } = await import("~/server/users");
            const result = await updateMemberStatus(
                data.userId,
                operatorId as string, data.status
            );
            if (!result.success) {
                throw new Error(result.message || "Failed to update user status");
            }
            return result;
        },
        onSuccess: () => {
            // Invalidate members query to refresh data
            if (activeOperator?.id) {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.members(activeOperator.id) });
            }
            toast.success("User status updated successfully");
        },
        onError: (error) => {
            toast.error(error instanceof Error ? error.message : "Failed to update user status");
        }
    });
}