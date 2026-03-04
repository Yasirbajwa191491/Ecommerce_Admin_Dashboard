"use client"

import { useQuery } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { shouldEnableVersionCheck } from "~/lib/utils/build-info"

interface VersionInfo {
    version: string
    buildHash: string
    timestamp: string
    environment: string
}

// Store the initial build hash when the app first loads
let initialBuildHash: string | null = null

// Query key for version checking
const VERSION_QUERY_KEY = ["app-version"] as const

/**
 * Hook to check for app updates by comparing build hashes
 * Polls the server every 5 minutes to check for new deployments
 */
export function useVersionCheck() {
    const [hasUpdate, setHasUpdate] = useState(false)
    const [initialLoad, setInitialLoad] = useState(true)

    // Check if version checking should be enabled
    const isEnabled = shouldEnableVersionCheck()

    const { data: versionInfo, isError, error } = useQuery<VersionInfo>({
        queryKey: VERSION_QUERY_KEY,
        queryFn: async (): Promise<VersionInfo> => {
            const response = await fetch('/api/version', {
                cache: 'no-store',
                headers: {
                    'Cache-Control': 'no-cache',
                },
            })

            if (!response.ok) {
                throw new Error(`Version check failed: ${response.status}`)
            }

            return response.json()
        },

        // Only enable if version checking is turned on
        enabled: isEnabled,

        // Poll every 5 minutes for updates (only in production)
        refetchInterval: isEnabled ? 5 * 60 * 1000 : false, // 5 minutes

        // Always refetch when window gains focus
        refetchOnWindowFocus: isEnabled,

        // Don't cache - always get fresh data
        staleTime: 0,
        gcTime: 0,

        // Retry on error but with backoff
        retry: (failureCount, error) => {
            // Don't retry more than 3 times
            if (failureCount >= 3) return false

            // Don't retry on 4xx errors (client errors)
            if (error.message.includes('4')) return false

            return true
        },

        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
    })

    // Check for updates when version data changes
    useEffect(() => {
        if (!versionInfo?.buildHash) return

        // Store the initial build hash on first load
        if (initialBuildHash === null) {
            initialBuildHash = versionInfo.buildHash
            setInitialLoad(false)
            return
        }

        // Skip update detection on initial load
        if (initialLoad) {
            setInitialLoad(false)
            return
        }

        // Compare current build hash with initial one
        const hasNewVersion = initialBuildHash !== versionInfo.buildHash

        if (hasNewVersion && !hasUpdate) {
            console.log('🔄 New app version detected:', {
                initial: initialBuildHash,
                current: versionInfo.buildHash,
                version: versionInfo.version,
            })
            setHasUpdate(true)
        }
    }, [versionInfo, hasUpdate, initialLoad])

    // Function to refresh the app (reload the page)
    const refreshApp = () => {
        // Track the refresh event in PostHog if available
        if (typeof window !== 'undefined' && (window as any).posthog) {
            (window as any).posthog.capture('app_update_refresh', {
                previousBuildHash: initialBuildHash,
                newBuildHash: versionInfo?.buildHash,
                version: versionInfo?.version,
            })
        }

        // Clear all caches and reload
        if ('caches' in window) {
            caches.keys().then((names) => {
                names.forEach((name) => {
                    caches.delete(name)
                })
            })
        }

        // Force a hard reload
        window.location.reload()
    }

    // Function to dismiss the update notification
    const dismissUpdate = () => {
        setHasUpdate(false)
        // Update the stored initial hash so we don't show again until next update
        initialBuildHash = versionInfo?.buildHash || null
    }

    return {
        hasUpdate,
        versionInfo,
        refreshApp,
        dismissUpdate,
        isCheckingVersion: !versionInfo && !isError,
        checkError: error,
    }
}

/**
 * Hook to manually trigger a version check
 * Useful for forcing an immediate check
 */
export function useManualVersionCheck() {
    const { refetch } = useQuery({
        queryKey: VERSION_QUERY_KEY,
        enabled: false, // Don't run automatically
    })

    const checkForUpdates = async () => {
        const result = await refetch()
        return result.data
    }

    return { checkForUpdates }
} 