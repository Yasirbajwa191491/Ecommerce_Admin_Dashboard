"use client";

import { MessageCircle } from "lucide-react";
import { IntercomAPI } from "~/components/providers/intercom-provider";
import { Button } from "~/components/ui/button";
import { env } from "~/env";

interface ContactSupportButtonProps {
    location?: string;
    prefilledMessage?: string;
    variant?: "default" | "outline" | "ghost";
    size?: "sm" | "default" | "lg";
}

export function ContactSupportButton({
    location = "unknown",
    prefilledMessage,
    variant = "outline",
    size = "default"
}: ContactSupportButtonProps) {
    const handleContactSupport = () => {
        // Track the support button click
        IntercomAPI.trackEvent("support_button_clicked", {
            location,
            timestamp: new Date().toISOString(),
            had_prefilled_message: !!prefilledMessage,
        });

        // Show the chat with optional prefilled message
        if (prefilledMessage) {
            IntercomAPI.showNewMessage(prefilledMessage);
        } else {
            IntercomAPI.showMessages();
        }
    };

    // Don't render the button if Intercom is not configured
    if (!env.NEXT_PUBLIC_INTERCOM_APP_ID || env.NEXT_PUBLIC_INTERCOM_APP_ID === 'your_intercom_app_id_here') {
        return null;
    }

    return (
        <Button
            onClick={handleContactSupport}
            variant={variant}
            size={size}
            className="gap-2"
        >
            <MessageCircle className="h-4 w-4" />
            Contact Support
        </Button>
    );
}

// Specialized buttons for common use cases
export function HelpDeskButton() {
    return (
        <ContactSupportButton
            location="help_desk"
            prefilledMessage="I need help with using the system..."
            variant="default"
        />
    );
}

export function BugReportButton() {
    return (
        <ContactSupportButton
            location="bug_report"
            prefilledMessage="I found a bug: "
            variant="outline"
        />
    );
}

export function FeatureRequestButton() {
    return (
        <ContactSupportButton
            location="feature_request"
            prefilledMessage="I'd like to request a new feature: "
            variant="ghost"
        />
    );
} 