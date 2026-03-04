"use client";

import { Check, MoreVertical, Send, X } from "lucide-react";
import { Button } from "~/components/ui/button";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "~/components/ui/hover-card";
import { cn } from "~/lib/utils";

type Props = {
    show: boolean;
    loading?: boolean;
    onSaveAndSend: () => void;
    onCancel?: () => void;
    onMarkAsSent?: () => void;
    className?: string;
    showMarkAsSent?: boolean;
};

export default function DefaultFloatingBar({
    show,
    loading = false,
    onSaveAndSend,
    onCancel,
    onMarkAsSent,
    className,
    showMarkAsSent = false,
}: Props) {
    if (!show) return null;

    return (
        <div className={cn(
            "fixed bottom-4 left-[calc(1/2*100%+120px)] z-50 -translate-x-1/2 transform",
            className
        )}>
            <div className="flex flex-col items-center gap-2 bg-black px-4 rounded-xl py-2">
                {/* Main floating bar */}
                <div className="flex items-center bg-white rounded-lg shadow-lg overflow-hidden">
                    {/* Three dots icon with hover card */}
                    <HoverCard>
                        <HoverCardTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-12 w-12 text-black p-0"
                            >
                                <MoreVertical className="h-5 w-5" />
                            </Button>
                        </HoverCardTrigger>
                        <HoverCardContent
                            side="top"
                            sideOffset={8}
                            className="w-auto p-1 bg-white border border-gray-200 rounded-lg shadow-lg"
                        >
                            {showMarkAsSent && onMarkAsSent && (
                                <Button
                                    variant="ghost"
                                    onClick={onMarkAsSent}
                                    className="w-full justify-start gap-2 hover:bg-gray-50 text-gray-900"
                                >
                                    <Check className="h-4 w-4" />
                                    Mark as Sent
                                </Button>
                            )}
                            {onCancel && (
                                <Button
                                    variant="ghost"
                                    onClick={onCancel}
                                    className="w-full justify-start gap-2 hover:bg-gray-50 text-gray-900"
                                >
                                    <X className="h-4 w-4" />
                                    Cancel
                                </Button>
                            )}
                        </HoverCardContent>
                    </HoverCard>

                    {/* Main Send button */}
                    <Button
                        onClick={onSaveAndSend}
                        disabled={loading}
                        variant="ghost"
                        className="h-12 px-6 border-l text-black gap-2 font-medium"
                    >
                        <Send className="h-4 w-4" />
                        <span>Send By Email</span>
                    </Button>
                </div>
            </div>
        </div>
    );
} 