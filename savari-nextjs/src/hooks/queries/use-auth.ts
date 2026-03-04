"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";
import { authClient } from "~/lib/auth/auth-client";
import { captureEvent, resetUser } from "~/lib/posthog";

// Query Keys
export const AUTH_QUERY_KEYS = {
    session: ["auth", "session"] as const,
    operators: ["auth", "operators"] as const,
    activeOperator: ["auth", "active-operator"] as const,
    userRole: ["auth", "user-role"] as const,
    userWithOperators: ["auth", "userWithOperators"] as const,
} as const;

// Types
interface AuthUser {
    firstName: string;
    lastName: string;
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image?: string | null;
    createdAt: Date;
    updatedAt: Date;
    cacheHash?: string;
    activeOperatorId?: string | null;
    role?: string;
    activeOperatorCurrency?: string;
    activeOperatorCountry?: string;
    activeOperatorTimezone?: string;
}

interface AuthSession {
    user: AuthUser;
    session: {
        id: string;
        userId: string;
        expiresAt: Date;
    };
}

interface Operator {
    id: string;
    name: string;
    slug: string | null;
    logo?: string | null;
    plan?: string | null;
    createdAt?: Date;
    currency?: string | null;
}

// Session Hook - optimized with better caching
export function useAuthSession() {
    return useQuery({
        queryKey: AUTH_QUERY_KEYS.session,
        queryFn: async () => {
            try {
                const session = await authClient.getSession();
                return session.data || null;
            } catch (error) {
                return null;
            }
        },
        staleTime: 1000 * 60 * 2, // 2 minutes - balanced for performance and security
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: 1, // Only retry once for failed session requests
        refetchOnWindowFocus: false, // Don't refetch on window focus for better performance
        refetchOnMount: true, // Always refetch on mount
        refetchOnReconnect: true, // Refetch when reconnecting
    });
}

// Operators Hook with improved performance
export function useOperators() {
    return useQuery({
        queryKey: AUTH_QUERY_KEYS.operators,
        queryFn: async () => {
            try {
                const { getClientOperatorData } = await import("~/server/operators");
                return await getClientOperatorData();
            } catch (error) {
                return {
                    operators: [],
                    activeOperator: null,
                    error: 'Failed to fetch operators'
                };
            }
        },
        staleTime: 1000 * 60 * 10, // 10 minutes - operators change infrequently
        gcTime: 1000 * 60 * 20, // 20 minutes
        retry: 2,
        refetchOnWindowFocus: false,
    });
}

// Separate operators hook with longer cache since operators change infrequently
export function useOperatorsOptimized() {
    return useQuery({
        queryKey: AUTH_QUERY_KEYS.operators,
        queryFn: async () => {
            try {
                const { getClientOperatorData } = await import("~/server/operators");
                return await getClientOperatorData();
            } catch (error) {
                return {
                    operators: [],
                    activeOperator: null,
                    error: 'Failed to fetch operators'
                };
            }
        },
        staleTime: 1000 * 60 * 15, // 15 minutes - operators change very infrequently
        gcTime: 1000 * 60 * 30, // 30 minutes
        retry: 1,
        refetchOnWindowFocus: false,
        refetchOnMount: false, // Don't refetch on mount if we have cached data
    });
}

// Note: useUserWithOperators was removed - use useAuthSession and useOperators separately

// User Role Hook for admin access
export function useUserRole() {
    return useQuery({
        queryKey: AUTH_QUERY_KEYS.userRole,
        queryFn: async (): Promise<{ role: string | null }> => {
            try {
                const { getUserRole } = await import("~/server/users");
                return await getUserRole();
            } catch (error) {
                return { role: null };
            }
        },
        staleTime: 1000 * 60 * 10, // 10 minutes - user roles change infrequently
        gcTime: 1000 * 60 * 20, // 20 minutes
        retry: 1,
        refetchOnWindowFocus: false,
    });
}

// Switch Operator Hook - optimized with optimistic updates
export function useSwitchOperator() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (operatorId: string) => {
            const { setActiveOperatorForUser } = await import("~/server/operators");
            const result = await setActiveOperatorForUser(operatorId);
            return result;
        },
        onMutate: async (operatorId: string) => {
            // Cancel outgoing refetches to prevent race conditions
            await queryClient.cancelQueries({ queryKey: AUTH_QUERY_KEYS.userWithOperators });
            await queryClient.cancelQueries({ queryKey: AUTH_QUERY_KEYS.operators });

            // Get current data
            const previousUserWithOperators = queryClient.getQueryData(AUTH_QUERY_KEYS.userWithOperators);
            const previousOperators = queryClient.getQueryData(AUTH_QUERY_KEYS.operators);

            // Optimistically update auth data for instant UI feedback
            if (previousUserWithOperators && previousOperators) {
                // Update userWithOperators with new active operator
                const operators = (previousOperators as any)?.operators || [];
                const newActiveOperator = operators.find((op: any) => op.id === operatorId);

                if (newActiveOperator) {
                    // Update the combined auth data
                    queryClient.setQueryData(AUTH_QUERY_KEYS.userWithOperators, {
                        ...previousUserWithOperators,
                        operators: {
                            ...(previousUserWithOperators as any).operators,
                            activeOperator: newActiveOperator
                        }
                    });

                    // Also update individual operators query
                    queryClient.setQueryData(AUTH_QUERY_KEYS.operators, {
                        ...previousOperators,
                        activeOperator: newActiveOperator
                    });

                }
            }

            return { previousUserWithOperators, previousOperators };
        },
        onSuccess: (result, operatorId) => {

            // Validate that the server response matches our optimistic update
            if (result?.sessionData?.user?.activeOperatorId === operatorId) {

                // Update cache with confirmed server data (keeping optimistic structure)
                const currentUserWithOperators = queryClient.getQueryData(AUTH_QUERY_KEYS.userWithOperators);
                const currentOperators = queryClient.getQueryData(AUTH_QUERY_KEYS.operators);

                if (currentUserWithOperators && currentOperators) {
                    // Update with server-confirmed data while preserving structure
                    queryClient.setQueryData(AUTH_QUERY_KEYS.userWithOperators, {
                        ...currentUserWithOperators,
                        session: result.sessionData
                    });
                }
            } else {
                // Force refresh of auth data if server response differs
                void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.userWithOperators });
                void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEYS.operators });
            }

            // Track operator switch in PostHog
            captureEvent('operator_switched', {
                newOperatorId: operatorId,
                timestamp: new Date().toISOString(),
            });

            // Only invalidate operator-dependent data in background (non-blocking)
            setTimeout(() => {
                void queryClient.invalidateQueries({ queryKey: ["businesses"] });
                void queryClient.invalidateQueries({ queryKey: ["customers"] });
                void queryClient.invalidateQueries({ queryKey: ["drivers"] });
                void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
                void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
            }, 1000); // Longer delay to ensure animation completes
        },
        onError: (error, operatorId, context) => {

            // Rollback optimistic updates
            if (context?.previousUserWithOperators) {
                queryClient.setQueryData(AUTH_QUERY_KEYS.userWithOperators, context.previousUserWithOperators);
            }
            if (context?.previousOperators) {
                queryClient.setQueryData(AUTH_QUERY_KEYS.operators, context.previousOperators);
            }

            // Track operator switch failure
            captureEvent('operator_switch_failed', {
                error: error instanceof Error ? error.message : 'Unknown error',
                timestamp: new Date().toISOString(),
            });
        },
    });
}

// Sign Out Hook
export function useSignOut() {
    const queryClient = useQueryClient();
    const router = useRouter();

    return useMutation({
        mutationFn: async () => {
            try {

                // Clear PostHog user identity first
                resetUser();

                // Clear client-side immediately
                queryClient.clear();
                queryClient.setQueryData(AUTH_QUERY_KEYS.userWithOperators, null);
                queryClient.setQueryData(AUTH_QUERY_KEYS.session, null);
                queryClient.setQueryData(AUTH_QUERY_KEYS.operators, { operators: [], activeOperator: null });

                // Use our custom logout API endpoint for more reliable server session clearing
                await fetch('/api/auth/logout', {
                    method: 'POST',
                    credentials: 'include', // Ensure cookies are sent
                });

                // Also call authClient signOut as backup
                try {
                    await authClient.signOut();
                } catch (error) {
                }

                // Force clear ALL auth-related cookies immediately
                if (typeof window !== 'undefined') {
                    const cookieNames = [
                        'better-auth.session_token',
                        'better-auth.session-token',
                        'savari-session',
                        'next-auth.session-token',
                        'auth-token',
                        'session',
                        '__session'
                    ];

                    // Clear cookies aggressively
                    cookieNames.forEach(name => {
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${window.location.hostname}`;
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${window.location.hostname}`;
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Strict; Secure`;
                        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/api/auth`;
                    });

                    // Clear storage
                    try {
                        localStorage.clear();
                        sessionStorage.clear();
                    } catch (e) {
                    }
                }

                return { success: true };
            } catch (error) {
                return { success: false, error };
            }
        },
        onSuccess: () => {
            toast.success('Signed out successfully', {
                duration: 800,
            });

            // Force a hard redirect with a bit more delay to ensure server processes logout
            if (typeof window !== 'undefined') {
                setTimeout(() => {
                    window.location.href = '/';
                }, 500); // Longer delay to ensure logout is processed
            }
        },
        onError: (error) => {
            toast.error('Logout error, redirecting anyway', {
                duration: 1000,
            });

            // Force redirect even on error
            if (typeof window !== 'undefined') {
                setTimeout(() => {
                    window.location.href = '/';
                }, 500);
            }
        },
    });
}

// User Auth Hook - safer extraction
export function useAuthUser() {
    const { data: session, isLoading, error } = useAuthSession();

    return session?.user || null;
}

export function useActiveOperator() {
    const { data: operatorsData, isLoading, error } = useOperators();

    return operatorsData?.activeOperator || null;
}

// Hook to get active operator with full details including domain
export function useActiveOperatorDetails() {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: ["auth", "active-operator-details", activeOperator?.id || "none"],
        queryFn: async () => {
            if (!activeOperator?.id) {
                return null;
            }

            const { getPublicOperatorById } = await import("~/server/operators");
            return await getPublicOperatorById(activeOperator.id);
        },
        enabled: !!activeOperator?.id, // Only enabled when we have operator ID
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    });
}

export function useIsAuthenticated() {
    const { data: session, isLoading } = useAuthSession();
    return !isLoading && !!session?.user;
}

export function useIsAdmin() {
    const { data: userRole, isLoading } = useUserRole();
    return !isLoading && userRole?.role === 'savari_admin';
}

export function usePrefetchOperators() {
    const queryClient = useQueryClient();

    const prefetchOperators = async () => {
        try {
            await queryClient.prefetchQuery({
                queryKey: AUTH_QUERY_KEYS.operators,
                queryFn: async () => {
                    const { getClientOperatorData } = await import("~/server/operators");
                    return await getClientOperatorData();
                },
                staleTime: 1000 * 60 * 5, // 5 minutes
            });
        } catch (error) {
            // Don't throw - let the component handle the error
        }
    };

    const prefetchUserWithOperators = async () => {
        try {
            await queryClient.prefetchQuery({
                queryKey: AUTH_QUERY_KEYS.userWithOperators,
                queryFn: async () => {
                    const [sessionResult, operatorsResult] = await Promise.all([
                        authClient.getSession().catch(() => ({ data: null })),
                        import("~/server/operators").then(module =>
                            module.getClientOperatorData().catch(() => ({
                                operators: [],
                                activeOperator: null,
                                error: 'No operator context available'
                            }))
                        )
                    ]);

                    return {
                        session: sessionResult.data || null,
                        operators: operatorsResult
                    };
                },
                staleTime: 1000 * 60 * 5, // 5 minutes
            });
        } catch (error) {
            // Don't throw - let the component handle the error
        }
    };

    return {
        prefetchOperators,
        prefetchUserWithOperators,
    };
}

// Member Role Hook for active operator
export function useMemberRole() {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: ["auth", "member-role", activeOperator?.id],
        queryFn: async (): Promise<{ role: string | null }> => {
            try {
                if (!activeOperator?.id) {
                    return { role: null };
                }

                const { getCurrentUserMemberRole } = await import("~/server/users");
                return await getCurrentUserMemberRole(activeOperator.id);
            } catch (error) {
                return { role: null };
            }
        },
        enabled: !!activeOperator?.id,
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
    });
}

export function useOperatorCurrency() {
    const session = useAuthSession().data;
    return (session?.user as any)?.activeOperatorCurrency ?? "";
}

export function useOperatorCurrencySign() {
    try {
        const currency = useOperatorCurrency();
        if (!currency) {
            // Don't log error for missing currency - this is expected when not authenticated
            return "";
        }
        return (0).toLocaleString('en', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).replace(/\d/g, '').trim();
    } catch (error) {
        return "";
    }
}

export function useOperatorCountry() {
    const session = useAuthSession().data;
    return (session?.user as any)?.activeOperatorCountry ?? "";
}

export function useOperatorTimezone() {
    const session = useAuthSession().data;
    return (session?.user as any)?.activeOperatorTimezone ?? "";
}

// Periodic session validation hook
export function usePeriodicSessionCheck() {
    const { data: session, refetch } = useAuthSession();

    useEffect(() => {
        // Check session every 5 minutes instead of 2 minutes
        const interval = setInterval(() => {
            refetch();
        }, 5 * 60 * 1000); // 5 minutes

        return () => clearInterval(interval);
    }, [refetch]);

    return { session };
}

// Session monitoring hook to detect invalid sessions and redirect
export function useSessionMonitor() {
    const { data: session, error } = useAuthSession();
    const router = useRouter();

    useEffect(() => {
        // If session fetch fails or returns null, redirect to login
        if (error || !session) {
            const currentPath = window.location.pathname;
            const isPublicRoute = currentPath.startsWith('/login') ||
                currentPath.startsWith('/signup') ||
                currentPath.startsWith('/forgot-password') ||
                currentPath.startsWith('/reset-password') ||
                currentPath === '/';

            if (!isPublicRoute) {
                router.push('/');
            }
        }
    }, [session, error, router]);

    return { session, error };
}

export function useCanAccessUserManagement() {
    const { data: userRoleData } = useUserRole();
    const { data: memberRoleData } = useMemberRole();

    const userRole = userRoleData?.role?.toLowerCase();
    const memberRole = memberRoleData?.role?.toLowerCase();

    // According to middleware.ts, these roles can access user management
    const allowedRoles = ['admin', 'owner', 'savari_admin'];

    // Check if either the global user role or the operator-specific member role has access
    return allowedRoles.includes(userRole || '') || allowedRoles.includes(memberRole || '');
}