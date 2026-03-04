"use client";

import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "~/components/ui/tooltip";
import { cn } from "~/lib/utils";

interface User {
    id: string;
    name: string;
    avatar?: string;
    email?: string;
    isOnline?: boolean;
    lastSeen?: Date;
}

interface AvatarStackProps {
    users: User[];
    maxVisible?: number;
    size?: "sm" | "md" | "lg";
    className?: string;
}

function formatLastSeen(date: Date): string {
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';

    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;

    return date.toLocaleDateString();
}

function getUserInitials(name: string): string {
    return name
        .split(' ')
        .map(part => part.charAt(0))
        .join('')
        .toUpperCase()
        .slice(0, 2);
}

export function AvatarStack({
    users = [],
    maxVisible = 4,
    size = "md",
    className
}: AvatarStackProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return null;
    }

    const sizeClasses = {
        sm: "size-7",
        md: "size-9",
        lg: "size-11"
    };

    const visibleUsers = users.slice(0, maxVisible);
    const remainingCount = users.length - maxVisible;
    const hasMore = remainingCount > 0;

    if (users.length === 0) {
        return null;
    }

    return (
        <TooltipProvider>
            <div className={cn("flex items-center gap-2 p-2 rounded-lg bg-muted/30 border border-border/50", className)}>
                <div className="flex space-x-1.5">
                    {visibleUsers.map((user, index) => (
                        <Tooltip key={user.id}>
                            <TooltipTrigger asChild>
                                <div className="relative cursor-pointer transition-all duration-300 hover:scale-110 hover:z-10">
                                    <Avatar
                                        className={cn(
                                            sizeClasses[size],
                                            "border-2 border-background shadow-md transition-all duration-300",
                                            user.isOnline
                                                ? "ring-2 ring-green-400/60 grayscale-0 shadow-green-400/20"
                                                : "ring-2 ring-gray-300/50 grayscale opacity-60 hover:opacity-85 hover:grayscale-0"
                                        )}
                                    >
                                        <AvatarImage
                                            src={user.avatar}
                                            alt={user.name}
                                            className={cn(
                                                "transition-all duration-300",
                                                !user.isOnline && "grayscale"
                                            )}
                                        />
                                        <AvatarFallback
                                            className={cn(
                                                "text-xs font-semibold bg-gradient-to-br from-blue-500 to-purple-600 text-white transition-all duration-300",
                                                !user.isOnline && "grayscale opacity-70 from-gray-400 to-gray-500"
                                            )}
                                        >
                                            {getUserInitials(user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    {/* Online indicator */}
                                    {user.isOnline && (
                                        <div className="absolute -bottom-0.5 -right-0.5 size-3.5 bg-green-400 border-2 border-white rounded-full shadow-sm">
                                            <div className="absolute inset-0 bg-green-400 rounded-full animate-ping opacity-75" />
                                        </div>
                                    )}
                                </div>
                            </TooltipTrigger>
                            <TooltipContent className="bg-popover border text-popover-foreground shadow-xl" sideOffset={8}>
                                <div className="text-center py-1">
                                    <p className="font-semibold text-sm">{user.name}</p>
                                    {user.isOnline ? (
                                        <div className="flex items-center justify-center gap-1.5 mt-1">
                                            <div className="size-2 bg-green-500 rounded-full animate-pulse" />
                                            <p className="text-xs text-green-600 font-medium">Viewing now</p>
                                        </div>
                                    ) : user.lastSeen ? (
                                        <p className="text-xs text-muted-foreground mt-1">
                                            Last seen {formatLastSeen(user.lastSeen)}
                                        </p>
                                    ) : (
                                        <p className="text-xs text-muted-foreground mt-1">Offline</p>
                                    )}
                                </div>
                            </TooltipContent>
                        </Tooltip>
                    ))}

                    {hasMore && (
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <div className="relative cursor-pointer transition-all duration-300 hover:scale-110">
                                    <Avatar className={cn(sizeClasses[size], "border-2 border-background shadow-md bg-gradient-to-br from-gray-100 to-gray-200 hover:from-gray-200 hover:to-gray-300 transition-all duration-300")}>
                                        <AvatarFallback className="text-xs font-bold text-gray-600 bg-transparent">
                                            +{remainingCount}
                                        </AvatarFallback>
                                    </Avatar>
                                </div>
                            </TooltipTrigger>
                            <TooltipContent className="bg-popover border text-popover-foreground shadow-xl" sideOffset={8}>
                                <div className="text-center py-1">
                                    <p className="font-semibold text-sm">{remainingCount} more viewer{remainingCount !== 1 ? 's' : ''}</p>
                                    <p className="text-xs text-muted-foreground mt-1">Recently active</p>
                                </div>
                            </TooltipContent>
                        </Tooltip>
                    )}
                </div>

                {users.length > 0 && (
                    <div className="ml-1 flex items-center gap-1">
                        <div className="size-1.5 bg-green-400 rounded-full animate-pulse" />
                        <span className="text-xs font-medium text-muted-foreground">
                            {users.filter(u => u.isOnline).length} viewing
                        </span>
                    </div>
                )}
            </div>
        </TooltipProvider>
    );
} 