"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { type IntegrationSettingsData } from "~/lib/validations/stripe"
import {
    connectStripeManual,
    connectWonderful,
    disconnectStripe,
    disconnectStripeManual,
    disconnectWonderful,
    getIntegrationSettings,
    getStripeConnectionStatus,
    getStripeManualConnectionStatus,
    getWonderfulConnectionStatus,
    redirectToStripe,
    updateIntegrationActiveStatus,
    updateIntegrationSettings
} from "~/server/integration-settings"

// ✅ Query Keys - Centralized and typed
const QUERY_KEYS = {
    integrations: ["integrations"] as const,
    settings: ["integrations", "settings"] as const,
    stripeStatus: ["integrations", "stripe", "status"] as const,
    stripeManualStatus: ["integrations", "stripe", "manual", "status"] as const,
    wonderfulStatus: ["integrations", "wonderful", "status"] as const,
} as const

// ✅ Get Integration Settings
export function useIntegrationSettings() {
    return useQuery({
        queryKey: QUERY_KEYS.settings,
        queryFn: async () => {
            try {
                const result = await getIntegrationSettings()
                return result || null
            } catch (error) {
                throw error
            }
        },
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
        retry: (failureCount, error) => {
            if (error.message.includes('Authentication')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    })
}

// ✅ Get Stripe Connection Status
export function useStripeConnectionStatus() {
    return useQuery({
        queryKey: QUERY_KEYS.stripeStatus,
        queryFn: async () => {
            try {
                const result = await getStripeConnectionStatus()
                return result || { connected: false, active: false, accountId: null, hasConfig: false }
            } catch (error) {
                return { connected: false, active: false, accountId: null, hasConfig: false }
            }
        },
        staleTime: 1000 * 30, // 30 seconds - small non-zero to prevent excessive refetching
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: 1,
        refetchOnWindowFocus: false, // Prevent excessive refetching on window focus
        refetchOnMount: true,
    })
}

// ✅ Get Wonderful Connection Status
export function useWonderfulConnectionStatus() {
    return useQuery({
        queryKey: QUERY_KEYS.wonderfulStatus,
        queryFn: async () => {
            try {
                const result = await getWonderfulConnectionStatus()
                return result || { connected: false, active: false, hasApiKey: false }
            } catch (error) {
                return { connected: false, active: false, hasApiKey: false }
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: 1,
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    })
}

// ✅ Update Integration Settings
export function useUpdateIntegrationSettings() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: Partial<IntegrationSettingsData>) => {
            const result = await updateIntegrationSettings(data)
            if (!result.success) {
                throw new Error(result.error || "Failed to update integration settings")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate all integration-related queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.integrations })
            toast.success("Integration settings updated successfully")
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to update integration settings")
        },
    })
}

// ✅ Update Integration Active Status
export function useUpdateIntegrationActiveStatus() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async (data: { integrationId: string; active: boolean }) => {
            const result = await updateIntegrationActiveStatus(data.integrationId, data.active)
            if (!result.success) {
                throw new Error(result.error || "Failed to update integration status")
            }
            return result
        },
        onSuccess: (result, variables) => {
            // Invalidate relevant queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settings })
            if (variables.integrationId === "stripe") {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stripeStatus })
            } else if (variables.integrationId === "stripe-config") {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stripeManualStatus })
            } else if (variables.integrationId === "wonderful") {
                queryClient.invalidateQueries({ queryKey: QUERY_KEYS.wonderfulStatus })
            }
            toast.success(`Integration ${variables.active ? 'activated' : 'deactivated'} successfully`)
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to update integration status")
        },
    })
}

// ✅ Stripe Mutations

export function useStripeConnect() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async () => {
            const result = await redirectToStripe()
            if (!result.success) {
                throw new Error(result.error || "Failed to connect to Stripe")
            }
            return result
        },
        onSuccess: (result) => {
            if (result.url) {
                // Redirect to Stripe OAuth
                window.location.href = result.url
            }
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to connect to Stripe")
        },
    })
}

export function useStripeDisconnect() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async () => {
            const result = await disconnectStripe()
            if (!result.success) {
                throw new Error(result.error || "Failed to disconnect Stripe")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate integration queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stripeStatus })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settings })
            toast.success("Stripe disconnected successfully")
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to disconnect Stripe")
        },
    })
}

// ✅ Stripe Manual Configuration Mutations

export function useStripeManualConnectionStatus() {
    return useQuery({
        queryKey: QUERY_KEYS.stripeManualStatus,
        queryFn: async () => {
            try {
                const result = await getStripeManualConnectionStatus()
                return result || { connected: false, active: false, hasKeys: false }
            } catch (error) {
                return { connected: false, active: false, hasKeys: false }
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: 1,
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    })
}

export function useStripeManualConnect() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async ({ publishableKey, secretKey }: { publishableKey: string; secretKey: string }) => {
            // Validate inputs before making the API call
            if (!publishableKey || !publishableKey.trim()) {
                throw new Error("Publishable key is required")
            }
            if (!secretKey || !secretKey.trim()) {
                throw new Error("Secret key is required")
            }
            if (!publishableKey.trim().startsWith("pk_")) {
                throw new Error("Publishable key must start with 'pk_'")
            }
            if (!secretKey.trim().startsWith("sk_")) {
                throw new Error("Secret key must start with 'sk_'")
            }

            const result = await connectStripeManual(publishableKey.trim(), secretKey.trim())
            if (!result.success) {
                throw new Error(result.error || "Failed to configure Stripe")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate integration queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stripeManualStatus })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settings })
            toast.success("Stripe configured successfully")
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to configure Stripe")
        },
    })
}

export function useStripeManualDisconnect() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async () => {
            const result = await disconnectStripeManual()
            if (!result.success) {
                throw new Error(result.error || "Failed to disconnect Stripe")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate integration queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.stripeManualStatus })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settings })
            toast.success("Stripe disconnected successfully")
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to disconnect Stripe")
        },
    })
}

// ✅ Wonderful Mutations

export function useWonderfulConnect() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async ({ apiKey }: { apiKey: string }) => {
            // Validate inputs before making the API call
            if (!apiKey || !apiKey.trim()) {
                throw new Error("API key is required")
            }

            const result = await connectWonderful(apiKey.trim())
            if (!result.success) {
                throw new Error(result.error || "Failed to connect Wonderful")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate integration queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.wonderfulStatus })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settings })
            toast.success("Wonderful connected successfully")
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to connect Wonderful")
        },
    })
}

export function useWonderfulDisconnect() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: async () => {
            const result = await disconnectWonderful()
            if (!result.success) {
                throw new Error(result.error || "Failed to disconnect Wonderful")
            }
            return result
        },
        onSuccess: () => {
            // Invalidate integration queries
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.wonderfulStatus })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settings })
            toast.success("Wonderful disconnected successfully")
        },
        onError: (error: Error) => {
            toast.error(error.message || "Failed to disconnect Wonderful")
        },
    })
} 