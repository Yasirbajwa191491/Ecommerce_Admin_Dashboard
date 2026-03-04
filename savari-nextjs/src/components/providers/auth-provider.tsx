"use client";

import React, { createContext, useContext, useMemo } from "react";
import { useAuthSession } from "~/hooks/queries/use-auth";

// Auth Context
interface AuthContextType {
    // Session data
    user: any | null;
    session: any | null;
    isAuthenticated: boolean;
    isLoading: boolean;

    // Operators data
    operators: any[];
    activeOperator: any | null;
    operatorsLoading: boolean;
    operatorsError: any;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Provider component
interface AuthProviderProps {
    children: React.ReactNode;
}

// Session monitoring component
function SessionMonitor() {
    // Temporarily disabled for debugging
    // useSessionMonitor(); // This will handle session validation and redirects
    // usePeriodicSessionCheck(); // This will periodically check session validity
    return null;
}

export function AuthProvider({ children }: AuthProviderProps) {
    // Get basic session data first
    const { data: session, isLoading: sessionLoading, error: sessionError } = useAuthSession();

    // Debug logging
    React.useEffect(() => {
        console.log('🔍 AuthProvider Debug:', {
            hasSession: !!session,
            sessionLoading,
            sessionError: sessionError?.message,
            sessionUser: session?.user?.name
        });
    }, [session, sessionLoading, sessionError]);

    // Memoize context value to prevent unnecessary re-renders
    const contextValue: AuthContextType = useMemo(() => {
        const result = {
            // Session
            user: session?.user || null,
            session: session?.session || null,
            isAuthenticated: !!session?.user,
            isLoading: sessionLoading,

            // Operators - temporarily empty
            operators: [],
            activeOperator: null,
            operatorsLoading: false,
            operatorsError: sessionError,
        };

        console.log('🏗️ AuthProvider: Building context value', {
            hasUser: !!result.user,
            isAuthenticated: result.isAuthenticated,
            isLoading: result.isLoading
        });

        return result;
    }, [session, sessionLoading, sessionError]);

    return (
        <>
            <SessionMonitor />
            <AuthContext.Provider value={contextValue}>
                {children}
            </AuthContext.Provider>
        </>
    );
}

// Hook to use auth context
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}

// Backward compatibility hooks (can be removed in Phase 4)
export function useAuthCompatibility() {
    const auth = useAuth();

    return {
        // Return auth context directly to avoid duplication
        ...auth,
    };
} 