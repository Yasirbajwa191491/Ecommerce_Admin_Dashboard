import { posthog } from './posthog';

// Error severity levels
export type ErrorSeverity = 'low' | 'normal' | 'high' | 'critical';

// Error context interface
export interface ErrorContext {
    userId?: string;
    operatorId?: string;
    userEmail?: string;
    operatorName?: string;
    url?: string;
    userAgent?: string;
    timestamp?: string;
    componentStack?: string;
    errorBoundary?: string;
    action?: string;
    operation?: string;
    errorId?: string;
    form_name?: string;
    field_name?: string;
    metadata?: Record<string, any>;
}

// Enhanced error tracking with PostHog
export class ErrorTracker {
    private static getBaseContext(): ErrorContext {
        return {
            url: typeof window !== 'undefined' ? window.location.href : undefined,
            userAgent: typeof window !== 'undefined' ? navigator.userAgent : undefined,
            timestamp: new Date().toISOString(),
        };
    }

    /**
     * Track JavaScript errors with full context and session replay link
     */
    static trackError(
        error: Error,
        context: Partial<ErrorContext> = {},
        severity: ErrorSeverity = 'normal'
    ) {
        const fullContext = {
            ...this.getBaseContext(),
            ...context,
            error_message: error.message,
            error_name: error.name,
            error_stack: error.stack,
            severity,
            // Capture session replay URL for debugging
            ...(typeof window !== 'undefined' && posthog && posthog.get_session_replay_url && {
                session_replay_url: posthog.get_session_replay_url()
            }),
            // Add session ID for linking to replays
            ...(typeof window !== 'undefined' && posthog && posthog.get_session_id && {
                session_id: posthog.get_session_id()
            }),
        };

        // Send to PostHog as $exception event (required for error tracking page)
        if (typeof window !== 'undefined' && posthog) {
            // Use captureException for proper error tracking integration
            posthog.captureException(error, fullContext);
        }

        // Log to console in development
        if (process.env.NODE_ENV === 'development') {
        }
    }

    /**
     * Track API errors specifically
     */
    static trackApiError(
        endpoint: string,
        method: string,
        statusCode: number,
        error: Error,
        context: Partial<ErrorContext> = {}
    ) {
        const apiContext = {
            ...context,
            api_endpoint: endpoint,
            api_method: method,
            api_status_code: statusCode,
            error_type: 'api_error',
        };

        this.trackError(error, apiContext, statusCode >= 500 ? 'critical' : 'normal');
    }

    /**
     * Track database operation errors
     */
    static trackDatabaseError(
        operation: string,
        table: string,
        error: Error,
        context: Partial<ErrorContext> = {}
    ) {
        const dbContext = {
            ...context,
            db_operation: operation,
            db_table: table,
            error_type: 'database_error',
        };

        this.trackError(error, dbContext, 'high');
    }

    /**
     * Track authentication errors
     */
    static trackAuthError(
        authAction: string,
        error: Error,
        context: Partial<ErrorContext> = {}
    ) {
        const authContext = {
            ...context,
            auth_action: authAction,
            error_type: 'auth_error',
        };

        this.trackError(error, authContext, 'high');
    }

    /**
     * Track React component errors (for error boundaries)
     */
    static trackComponentError(
        componentName: string,
        error: Error,
        errorInfo: { componentStack?: string },
        context: Partial<ErrorContext> = {}
    ) {
        const componentContext = {
            ...context,
            component_name: componentName,
            component_stack: errorInfo.componentStack,
            error_type: 'component_error',
        };

        this.trackError(error, componentContext, 'high');
    }

    /**
     * Track user action errors (button clicks, form submissions, etc.)
     */
    static trackUserActionError(
        action: string,
        error: Error,
        context: Partial<ErrorContext> = {}
    ) {
        const actionContext = {
            ...context,
            user_action: action,
            error_type: 'user_action_error',
        };

        this.trackError(error, actionContext, 'normal');
    }

    /**
     * Track performance issues
     */
    static trackPerformanceIssue(
        issueType: string,
        metrics: Record<string, number>,
        context: Partial<ErrorContext> = {}
    ) {
        const perfContext = {
            ...this.getBaseContext(),
            ...context,
            performance_issue_type: issueType,
            ...metrics,
        };

        if (typeof window !== 'undefined' && posthog) {
            // Performance issues as regular events (not exceptions)
            posthog.capture('performance_issue', perfContext);
        }

        if (process.env.NODE_ENV === 'development') {
        }
    }

    /**
     * Track successful error recovery
     */
    static trackErrorRecovery(
        errorType: string,
        recoveryAction: string,
        context: Partial<ErrorContext> = {}
    ) {
        const recoveryContext = {
            ...this.getBaseContext(),
            ...context,
            error_type: errorType,
            recovery_action: recoveryAction,
        };

        if (typeof window !== 'undefined' && posthog) {
            posthog.capture('error_recovery', recoveryContext);
        }

        if (process.env.NODE_ENV === 'development') {
        }
    }
}

// Helper function to ensure proper $exception event capture with session replay context
export const capturePostHogException = (error: Error, context?: Record<string, any>) => {
    if (typeof window !== 'undefined' && posthog) {
        try {
            const enhancedContext = {
                ...context,
                // Always include session replay context for better debugging
                ...(posthog.get_session_replay_url && {
                    session_replay_url: posthog.get_session_replay_url()
                }),
                ...(posthog.get_session_id && {
                    session_id: posthog.get_session_id()
                }),
                timestamp: new Date().toISOString(),
            };

            posthog.captureException(error, enhancedContext);

            // Log in development for debugging
            if (process.env.NODE_ENV === 'development') {
            }
        } catch (captureError) {
        }
    } else if (process.env.NODE_ENV === 'development') {
    }
};

// Helper function for async operations
export async function withErrorTracking<T>(
    operation: () => Promise<T>,
    operationName: string,
    context: Partial<ErrorContext> = {}
): Promise<T> {
    try {
        return await operation();
    } catch (error) {
        if (error instanceof Error) {
            ErrorTracker.trackError(error, {
                ...context,
                operation: operationName,
            });
        }
        throw error;
    }
}

// Helper function for sync operations
export function withSyncErrorTracking<T>(
    operation: () => T,
    operationName: string,
    context: Partial<ErrorContext> = {}
): T {
    try {
        return operation();
    } catch (error) {
        if (error instanceof Error) {
            ErrorTracker.trackError(error, {
                ...context,
                operation: operationName,
            });
        }
        throw error;
    }
} 