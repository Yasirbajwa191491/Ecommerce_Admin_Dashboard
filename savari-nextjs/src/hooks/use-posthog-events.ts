"use client";

import { useCallback } from "react";
import { useAuth } from "~/components/providers/auth-provider";
import { ErrorTracker } from "~/lib/error-tracking";
import { captureEvent } from "~/lib/posthog";

/**
 * Custom hook for tracking PostHog events with user context
 */
export function usePostHogEvents() {
    const { user, activeOperator } = useAuth();

    const trackEvent = useCallback((
        eventName: string,
        properties: Record<string, any> = {}
    ) => {
        const eventProperties = {
            ...properties,
            // Always include user context when available
            ...(user && {
                userId: user.id,
                userEmail: user.email,
                userName: user.name,
            }),
            // Always include operator context when available
            ...(activeOperator && {
                operatorId: activeOperator.id,
                operatorName: activeOperator.name,
                operatorSlug: activeOperator.slug,
                operatorPlan: activeOperator.plan,
            }),
            // Add timestamp
            timestamp: new Date().toISOString(),
        };

        captureEvent(eventName, eventProperties);

        // Log in development for debugging
        if (process.env.NODE_ENV === 'development') {
        }
    }, [user, activeOperator]);

    // Predefined event tracking functions for common actions
    const trackPageView = useCallback((pageName: string, additionalProps?: Record<string, any>) => {
        trackEvent('page_viewed', {
            page: pageName,
            ...additionalProps,
        });
    }, [trackEvent]);

    const trackUserAction = useCallback((action: string, target: string, additionalProps?: Record<string, any>) => {
        trackEvent('user_action', {
            action,
            target,
            ...additionalProps,
        });
    }, [trackEvent]);

    const trackBusinessEvent = useCallback((category: string, action: string, additionalProps?: Record<string, any>) => {
        trackEvent('business_event', {
            category,
            action,
            ...additionalProps,
        });
    }, [trackEvent]);

    const trackFeatureUsage = useCallback((feature: string, action: string, additionalProps?: Record<string, any>) => {
        trackEvent('feature_usage', {
            feature,
            action,
            ...additionalProps,
        });
    }, [trackEvent]);

    const trackNavigation = useCallback((from: string, to: string, additionalProps?: Record<string, any>) => {
        trackEvent('navigation', {
            from,
            to,
            ...additionalProps,
        });
    }, [trackEvent]);

    const trackDataOperation = useCallback((
        operation: 'create' | 'read' | 'update' | 'delete',
        entity: string,
        additionalProps?: Record<string, any>
    ) => {
        trackEvent('data_operation', {
            operation,
            entity,
            ...additionalProps,
        });
    }, [trackEvent]);

    const trackError = useCallback((error: string, context?: string, additionalProps?: Record<string, any>) => {
        trackEvent('error_occurred', {
            error,
            context,
            ...additionalProps,
        });
    }, [trackEvent]);

    // Essential error tracking functions
    const trackFormError = useCallback((formName: string, error: Error, fieldName?: string) => {
        ErrorTracker.trackUserActionError(`form_error_${formName}`, error, {
            userId: user?.id,
            operatorId: activeOperator?.id,
            form_name: formName,
            field_name: fieldName,
        });
    }, [user?.id, activeOperator?.id]);

    const trackApiError = useCallback((endpoint: string, method: string, statusCode: number, error: Error) => {
        ErrorTracker.trackApiError(endpoint, method, statusCode, error, {
            userId: user?.id,
            operatorId: activeOperator?.id,
        });
    }, [user?.id, activeOperator?.id]);

    return {
        trackEvent,
        trackPageView,
        trackUserAction,
        trackBusinessEvent,
        trackFeatureUsage,
        trackNavigation,
        trackDataOperation,
        trackError,
        // Essential error tracking methods
        trackFormError,
        trackApiError,
    };
} 