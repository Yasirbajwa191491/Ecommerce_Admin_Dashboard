"use client";

import Intercom from "@intercom/messenger-js-sdk";
import { usePathname } from "next/navigation";
import React, { useEffect } from "react";
import { env } from "~/env.js";
import { useAuth } from "./auth-provider";

interface IntercomProviderProps {
    children: React.ReactNode;
}

// Helper function to calculate operator age category
function getOperatorAge(createdAt: Date): string {
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - new Date(createdAt).getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 7) return "new"; // Less than a week
    if (diffDays < 30) return "recent"; // Less than a month  
    if (diffDays < 365) return "established"; // Less than a year
    return "mature"; // More than a year
}

export function IntercomProvider({ children }: IntercomProviderProps) {
    const { user, activeOperator, isAuthenticated, isLoading } = useAuth();

    const pathname = usePathname(); // <-- Get current path

    // Check if the current path is a customer page
    const isCustomerPage = pathname?.startsWith("/customer/");

    useEffect(() => {

        if (isCustomerPage) {
            if ((window as any).Intercom) {
                (window as any).Intercom('shutdown');
                delete (window as any).intercomInitialized;
            }
            return;
        }


        // Only initialize if we have an Intercom app ID
        if (!env.NEXT_PUBLIC_INTERCOM_APP_ID || env.NEXT_PUBLIC_INTERCOM_APP_ID === 'your_intercom_app_id_here') {
            return;
        }

        // Check if already initialized to avoid multiple initializations
        if ((window as any).intercomInitialized) {
            return;
        }


        try {
            // Initialize Intercom based on authentication state
            if (isAuthenticated && user && !isLoading) {
                const intercomData: any = {
                    app_id: env.NEXT_PUBLIC_INTERCOM_APP_ID,
                    user_id: user.id,
                    email: user.email,
                    name: user.name,
                };

                if (user.createdAt) {
                    intercomData.created_at = Math.floor(new Date(user.createdAt).getTime() / 1000);
                }

                // Add operator context if available
                if (activeOperator) {
                    intercomData.custom_attributes = {
                        // Core operator info
                        operator_id: activeOperator.id,
                        operator_name: activeOperator.name,
                        operator_slug: activeOperator.slug,
                        operator_plan: activeOperator.plan || "free",

                        // User role in this operator
                        user_role: user.role || "member",

                        // Additional operator context (if available)
                        ...(activeOperator.createdAt && {
                            operator_created_at: Math.floor(new Date(activeOperator.createdAt).getTime() / 1000)
                        }),

                        // Enhanced operator data (available in some contexts)
                        ...((activeOperator as any).timeZone && {
                            operator_timezone: (activeOperator as any).timeZone
                        }),
                        ...((activeOperator as any).countryCode && {
                            operator_country: (activeOperator as any).countryCode
                        }),
                        ...((activeOperator as any).currency && {
                            operator_currency: (activeOperator as any).currency
                        }),
                        ...((activeOperator as any).domain && {
                            operator_domain: (activeOperator as any).domain
                        }),

                        // Logo info for visual context
                        operator_has_logo: !!(activeOperator.logo || (activeOperator as any).logoUrl),
                    };

                    // Enhanced tagging for better support routing
                    intercomData.tags = [
                        `operator:${activeOperator.slug || activeOperator.id}`,
                        `plan:${activeOperator.plan || "free"}`,
                        user.role ? `role:${user.role}` : "role:member",

                        // Additional contextual tags
                        ...(activeOperator.createdAt ? [`operator-age:${getOperatorAge(activeOperator.createdAt)}`] : []),
                        ...((activeOperator as any).countryCode ? [`country:${(activeOperator as any).countryCode}`] : []),
                    ].filter(Boolean);
                }

                if (user.emailVerified) {
                    intercomData.custom_attributes = {
                        ...intercomData.custom_attributes,
                        email_verified: true,
                    };
                }

                Intercom(intercomData);
            } else if (!isAuthenticated && !isLoading) {
                Intercom({
                    app_id: env.NEXT_PUBLIC_INTERCOM_APP_ID,
                });
            } else {
                return; // Don't mark as initialized yet
            }

            // Mark as initialized
            (window as any).intercomInitialized = true;

            // Wait a bit for Intercom to be fully ready
            setTimeout(() => {
                if (typeof window !== 'undefined' && (window as any).Intercom) {
                }
            }, 2000);

        } catch (error) {
        }
    }, [user, activeOperator, isAuthenticated, isLoading, isCustomerPage]);

    useEffect(() => {
        if (!(window as any).intercomInitialized) return;

        if (isCustomerPage) {
            (window as any).Intercom?.('hide');
            (window as any).Intercom?.('update', { hide_default_launcher: true });
        } else {
            (window as any).Intercom?.('update', { hide_default_launcher: false });
            (window as any).Intercom?.('show');
        }
    }, [isCustomerPage]);

    // Update operator context separately
    useEffect(() => {
        if (isAuthenticated && user && activeOperator && !isLoading &&
            env.NEXT_PUBLIC_INTERCOM_APP_ID && (window as any).intercomInitialized) {

            try {
                if ((window as any).Intercom) {
                    (window as any).Intercom('update', {
                        custom_attributes: {
                            // Core operator info
                            operator_id: activeOperator.id,
                            operator_name: activeOperator.name,
                            operator_slug: activeOperator.slug,
                            operator_plan: activeOperator.plan || "free",
                            user_role: user.role || "member",

                            // Additional operator context (if available)
                            ...(activeOperator.createdAt && {
                                operator_created_at: Math.floor(new Date(activeOperator.createdAt).getTime() / 1000)
                            }),

                            // Enhanced operator data
                            ...((activeOperator as any).timeZone && {
                                operator_timezone: (activeOperator as any).timeZone
                            }),
                            ...((activeOperator as any).countryCode && {
                                operator_country: (activeOperator as any).countryCode
                            }),
                            ...((activeOperator as any).currency && {
                                operator_currency: (activeOperator as any).currency
                            }),
                            ...((activeOperator as any).domain && {
                                operator_domain: (activeOperator as any).domain
                            }),

                            // Logo info
                            operator_has_logo: !!(activeOperator.logo || (activeOperator as any).logoUrl),
                        },

                        // Update tags as well
                        tags: [
                            `operator:${activeOperator.slug || activeOperator.id}`,
                            `plan:${activeOperator.plan || "free"}`,
                            user.role ? `role:${user.role}` : "role:member",
                            ...(activeOperator.createdAt ? [`operator-age:${getOperatorAge(activeOperator.createdAt)}`] : []),
                            ...((activeOperator as any).countryCode ? [`country:${(activeOperator as any).countryCode}`] : []),
                        ].filter(Boolean),
                    });
                }
            } catch (error) {
            }
        }
    }, [activeOperator?.id]);

    return <>{children}</>;
}

// Simple API using window.Intercom after package initialization
export const IntercomAPI = {
    show: () => {

        const tryShow = (attempt = 1) => {
            try {
                if (typeof window !== 'undefined' && (window as any).Intercom && (window as any).intercomInitialized) {
                    (window as any).Intercom('show');

                    // Also try to make it visible if it exists
                    const intercomFrame = document.querySelector('#intercom-frame');
                    if (intercomFrame) {
                        (intercomFrame as HTMLElement).style.display = 'block';
                    }

                    return true;
                } else {
                    console.warn(`⚠️ Attempt ${attempt}: Intercom not ready`, {
                        hasWindow: typeof window !== 'undefined',
                        hasIntercom: typeof window !== 'undefined' && !!(window as any).Intercom,
                        isInitialized: !!(window as any).intercomInitialized
                    });
                    return false;
                }
            } catch (error) {
                return false;
            }
        };

        // Try immediately
        if (tryShow(1)) {
            return;
        }

        // If that doesn't work, wait a bit and try again
        setTimeout(() => {
            if (tryShow(2)) {
                return;
            }

            // Final attempt with showMessages
            try {
                if ((window as any).Intercom) {
                    (window as any).Intercom('showMessages');
                }
            } catch (error) {
            }
        }, 1000);
    },

    hide: () => {
        try {
            if (typeof window !== 'undefined' && (window as any).Intercom) {
                (window as any).Intercom('hide');
            } else {
            }
        } catch (error) {
        }
    },

    showMessages: () => {
        try {
            if (typeof window !== 'undefined' && (window as any).Intercom) {
                (window as any).Intercom('showMessages');
            } else {
            }
        } catch (error) {
        }
    },

    showNewMessage: (message?: string) => {
        try {
            if (typeof window !== 'undefined' && (window as any).Intercom) {
                if (message) {
                    (window as any).Intercom('showNewMessage', message);
                } else {
                    (window as any).Intercom('showNewMessage');
                }
            } else {
            }
        } catch (error) {
        }
    },

    trackEvent: (eventName: string, metadata?: Record<string, any>) => {
        try {
            if (typeof window !== 'undefined' && (window as any).Intercom) {
                if (metadata) {
                    (window as any).Intercom('trackEvent', eventName, metadata);
                } else {
                    (window as any).Intercom('trackEvent', eventName);
                }
            } else {
            }
        } catch (error) {
        }
    },

    // Debug helper - call from browser console
    debug: () => {
        console.log("Environment:", {
            hasAppId: !!env.NEXT_PUBLIC_INTERCOM_APP_ID,
            appId: env.NEXT_PUBLIC_INTERCOM_APP_ID,
            isPlaceholder: env.NEXT_PUBLIC_INTERCOM_APP_ID === 'your_intercom_app_id_here'
        });
        console.log("Window state:", {
            hasWindow: typeof window !== 'undefined',
            hasIntercom: typeof window !== 'undefined' && !!(window as any).Intercom,
            intercomType: typeof window !== 'undefined' ? typeof (window as any).Intercom : 'undefined',
            isInitialized: !!(window as any).intercomInitialized
        });

        // Check for DOM elements
        const intercomFrame = document.querySelector('#intercom-frame');
        const intercomContainer = document.querySelector('.intercom-container');
        const intercomLauncher = document.querySelector('.intercom-launcher');

        console.log("DOM elements:", {
            hasFrame: !!intercomFrame,
            hasContainer: !!intercomContainer,
            hasLauncher: !!intercomLauncher,
            frameVisible: intercomFrame ? (intercomFrame as HTMLElement).style.display !== 'none' : false
        });

        if (typeof window !== 'undefined' && (window as any).Intercom) {

            // Test different Intercom methods
            const methods = ['show', 'showMessages', 'showNewMessage'];
            methods.forEach(method => {
                try {
                    (window as any).Intercom(method);
                } catch (e) {
                }
            });
        } else {
        }
    },

    // Manual force show - for testing
    forceShow: () => {

        // Try multiple approaches
        if ((window as any).Intercom) {
            try { (window as any).Intercom('show'); } catch (e) { console.error('show failed:', e); }
            try { (window as any).Intercom('showMessages'); } catch (e) { console.error('showMessages failed:', e); }
            try { (window as any).Intercom('showNewMessage'); } catch (e) { console.error('showNewMessage failed:', e); }
        }

        // Try to make launcher visible
        const launcher = document.querySelector('.intercom-launcher');
        if (launcher) {
            (launcher as HTMLElement).style.display = 'block';
            (launcher as HTMLElement).style.visibility = 'visible';
            (launcher as HTMLElement).click();
        }

        // Try to show any hidden frames
        const frame = document.querySelector('#intercom-frame');
        if (frame) {
            (frame as HTMLElement).style.display = 'block';
            (frame as HTMLElement).style.visibility = 'visible';
        }
    }
};

// Make IntercomAPI available globally for debugging
if (typeof window !== 'undefined') {
    (window as any).IntercomAPI = IntercomAPI;
} 