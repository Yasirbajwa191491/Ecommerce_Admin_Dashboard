"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "~/components/providers/auth-provider";
import { IntercomAPI } from "~/components/providers/intercom-provider";
import { env } from "~/env.js";

export function FloatingChatButton() {
    const [isVisible, setIsVisible] = useState(false);
    const [isHovered, setIsHovered] = useState(false);
    const { isAuthenticated, isLoading } = useAuth();

    // Only show the button if Intercom is configured
    useEffect(() => {
        if (env.NEXT_PUBLIC_INTERCOM_APP_ID && env.NEXT_PUBLIC_INTERCOM_APP_ID !== 'your_intercom_app_id_here') {
            // Delay showing the button slightly to avoid flash
            const timer = setTimeout(() => setIsVisible(true), 1000);
            return () => clearTimeout(timer);
        }
    }, []);

    // Don't render if Intercom is not configured or still loading
    if (!env.NEXT_PUBLIC_INTERCOM_APP_ID ||
        env.NEXT_PUBLIC_INTERCOM_APP_ID === 'your_intercom_app_id_here' ||
        isLoading ||
        !isVisible) {
        return null;
    }

    const handleChatClick = () => {

        // Track the floating button click
        IntercomAPI.trackEvent("floating_chat_button_clicked", {
            location: "floating_button",
            timestamp: new Date().toISOString(),
            user_authenticated: isAuthenticated,
        });

        // Show the Intercom messenger
        IntercomAPI.show();
    };

    return (
        <div className="fixed bottom-6 right-6 z-50">
            <button
                onClick={handleChatClick}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                className={`
          group relative flex h-14 w-14 items-center justify-center
          rounded-full bg-blue-600 text-white shadow-lg
          transition-all duration-300 ease-in-out
          hover:bg-blue-700 hover:scale-110 hover:shadow-xl
          focus:outline-none focus:ring-4 focus:ring-blue-300
          ${isHovered ? 'animate-pulse' : ''}
        `}
                aria-label="Open chat support"
            >
                {/* Chat Icon */}
                <MessageCircle className="h-6 w-6 transition-transform duration-200 group-hover:scale-110" />

                {/* Notification Dot (uncomment if you want to show unread messages indicator) */}
                {/* <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 border-2 border-white animate-ping" />
        <div className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 border-2 border-white" /> */}

                {/* Tooltip */}
                <div
                    className={`
            absolute right-full mr-3 top-1/2 -translate-y-1/2
            whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2
            text-sm text-white shadow-lg
            transition-all duration-200
            ${isHovered
                            ? 'opacity-100 translate-x-0'
                            : 'opacity-0 translate-x-2 pointer-events-none'
                        }
          `}
                >
                    Need help? Chat with us!
                    <div className="absolute left-full top-1/2 -translate-y-1/2 border-4 border-transparent border-l-gray-900" />
                </div>
            </button>
        </div>
    );
}

// Alternative minimal version without animations
export function SimpleFloatingChatButton() {
    const { isAuthenticated } = useAuth();

    if (!env.NEXT_PUBLIC_INTERCOM_APP_ID || env.NEXT_PUBLIC_INTERCOM_APP_ID === 'your_intercom_app_id_here') {
        return null;
    }

    const handleChatClick = () => {
        IntercomAPI.trackEvent("simple_chat_button_clicked", {
            user_authenticated: isAuthenticated,
        });
        IntercomAPI.show();
    };

    return (
        <button
            onClick={handleChatClick}
            className="fixed bottom-6 right-6 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-300"
            aria-label="Open chat"
        >
            <MessageCircle className="h-5 w-5" />
        </button>
    );
}

// Compact version that only shows icon
export function CompactFloatingChatButton() {
    if (!env.NEXT_PUBLIC_INTERCOM_APP_ID || env.NEXT_PUBLIC_INTERCOM_APP_ID === 'your_intercom_app_id_here') {
        return null;
    }

    return (
        <button
            onClick={() => IntercomAPI.show()}
            className="fixed bottom-4 right-4 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white shadow-md hover:bg-blue-700 hover:shadow-lg transition-all duration-200"
            aria-label="Chat"
        >
            <MessageCircle className="h-4 w-4" />
        </button>
    );
} 