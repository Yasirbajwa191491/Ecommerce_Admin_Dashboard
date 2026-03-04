"use client";

import { Composer, Thread } from "@liveblocks/react-ui";
import {
    AlertCircle,
    Check,
    ChevronRight,
    MessageCircle,
    MessageSquare,
    RotateCcw
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "~/components/providers/auth-provider";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "~/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "~/components/ui/tooltip";
import { getLiveBlocksContext } from "~/lib/liveblocks";
import { cn } from "~/lib/utils";

const threadStyles = `
  .live-comments-thread .lb-thread-comments .lb-comment:not(:first-child) {
    margin-left: 1.5rem !important;
    position: relative;
  }
  
  .live-comments-thread .lb-thread-comments .lb-comment:not(:first-child)::before {
    content: '';
    position: absolute;
    left: -0.75rem;
    top: 1rem;
    width: 0.5rem;
    height: 1px;
    background-color: hsl(var(--border));
    opacity: 0.4;
  }
  
  .live-comments-thread .lb-thread-comments .lb-comment:not(:first-child) {
    background-color: hsl(var(--muted) / 0.2) !important;
    border-left: 2px solid hsl(var(--primary) / 0.2) !important;
    border-radius: 0.375rem !important;
    padding-left: 0.75rem !important;
  }

  /* Hide ALL reaction icons and emoji pickers - but preserve resolve buttons */
  .lb-comment-reaction-button,
  .lb-comment-more-button,
  .lb-emoji-picker-trigger,
  .lb-thread-actions .lb-button[aria-label*="emoji"],
  .lb-thread-actions .lb-button[aria-label*="More"],
  .lb-composer-toolbar .lb-emoji-picker-trigger,
  .lb-comment-reactions,
  .lb-comment-reaction,
  .lb-thread-reactions,
  .lb-thread-reaction,
  .lb-emoji-picker,
  .lb-emoji-picker-button,
  [data-testid*="emoji"],
  [data-testid*="reaction"],
  .lb-button[aria-label*="Add reaction"],
  .lb-button[aria-label*="React"],
  
  /* Hide specific non-resolve buttons by targeting common patterns */
  .lb-thread-actions .lb-button[aria-label*="emoji"],
  .lb-thread-actions .lb-button[aria-label*="Add"],
  .lb-thread-actions .lb-button[title*="emoji"],
  .lb-thread-actions .lb-button[title*="More"],
  .lb-comment-actions .lb-button[aria-label*="emoji"],
  .lb-comment-actions .lb-button[aria-label*="More"] {
    display: none !important;
    visibility: hidden !important;
    opacity: 0 !important;
  }

  /* ALWAYS show resolve/unresolve buttons (not just on hover) - HIGHEST PRIORITY */
  .lb-thread-resolve-button,
  .lb-comment-resolve-button,
  .lb-thread-header .lb-button[aria-label*="resolve"],
  .lb-thread-header .lb-button[aria-label*="Resolve"],
  .lb-thread-header .lb-button[aria-label*="unresolve"],
  .lb-thread-header .lb-button[aria-label*="Unresolve"],
  .lb-thread-actions .lb-button[aria-label*="resolve"],
  .lb-thread-actions .lb-button[aria-label*="Resolve"],
  .lb-thread-actions .lb-button[aria-label*="unresolve"],
  .lb-thread-actions .lb-button[aria-label*="Unresolve"],
  .lb-thread-header button[data-variant="outline"],
  .lb-thread-actions button[data-variant="outline"],
  
  /* Additional selectors for resolve buttons */
  .lb-thread-header .lb-button[title*="resolve"],
  .lb-thread-header .lb-button[title*="Resolve"],
  .lb-thread-actions .lb-button[title*="resolve"],
  .lb-thread-actions .lb-button[title*="Resolve"],
  .lb-thread .lb-button[data-testid*="resolve"],
  .lb-thread .lb-button[class*="resolve"] {
    opacity: 1 !important;
    visibility: visible !important;
    display: inline-flex !important;
    pointer-events: auto !important;
  }

  /* Override ANY hover states that might hide resolve buttons */
  .lb-thread:not(:hover) .lb-thread-resolve-button,
  .lb-thread:not(:hover) .lb-comment-resolve-button,
  .lb-thread:not(:hover) .lb-thread-header .lb-button[aria-label*="resolve"],
  .lb-thread:not(:hover) .lb-thread-header .lb-button[aria-label*="Resolve"],
  .lb-thread:not(:hover) .lb-thread-header .lb-button[aria-label*="unresolve"],
  .lb-thread:not(:hover) .lb-thread-header .lb-button[aria-label*="Unresolve"],
  .lb-thread:not(:hover) .lb-thread-actions .lb-button[aria-label*="resolve"],
  .lb-thread:not(:hover) .lb-thread-actions .lb-button[aria-label*="Resolve"],
  .lb-thread:not(:hover) .lb-thread-actions .lb-button[aria-label*="unresolve"],
  .lb-thread:not(:hover) .lb-thread-actions .lb-button[aria-label*="Unresolve"] {
    opacity: 1 !important;
    visibility: visible !important;
    display: inline-flex !important;
    pointer-events: auto !important;
  }

  /* Force show resolve buttons in ALL states */
  .lb-thread.lb-thread-resolved .lb-thread-resolve-button,
  .lb-thread.lb-thread-resolved .lb-thread-header .lb-button,
  .lb-thread.lb-thread-resolved .lb-thread-actions .lb-button[aria-label*="resolve"],
  .lb-thread:hover .lb-thread-resolve-button,
  .lb-thread:focus .lb-thread-resolve-button {
    opacity: 1 !important;
    visibility: visible !important;
    display: inline-flex !important;
  }

  /* Fix z-index for popover elements */
  .lb-emoji-picker {
    z-index: 60 !important;
  }
  
  .lb-popover {
    z-index: 60 !important;
  }
  
  .lb-tooltip {
    z-index: 60 !important;
  }

  /* Hide Intercom widget when sidebar is open */
  .live-comments-sidebar-open .intercom-lightweight-app {
    z-index: 40 !important;
  }
  
  .live-comments-sidebar-open #intercom-frame {
    z-index: 40 !important;
  }
`;

interface LiveCommentsProps {
    jobId: string;
    jobType: "quote" | "booking";
    scrollToBottom?: boolean;
}

interface LiveCommentsSidebarProps {
    jobId: string;
    jobType: "quote" | "booking";
    className?: string;
}

function formatRelativeTime(date: Date | string | null): string {
    if (!date) return 'Just now';

    const now = new Date();
    const commentDate = new Date(date);
    const diffInSeconds = Math.floor((now.getTime() - commentDate.getTime()) / 1000);

    if (diffInSeconds < 60) return 'Just now';

    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) {
        return `${diffInMinutes} minute${diffInMinutes === 1 ? '' : 's'} ago`;
    }

    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) {
        return `${diffInHours} hour${diffInHours === 1 ? '' : 's'} ago`;
    }

    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) {
        return `${diffInDays} day${diffInDays === 1 ? '' : 's'} ago`;
    }

    const diffInWeeks = Math.floor(diffInDays / 7);
    if (diffInWeeks < 4) {
        return `${diffInWeeks} week${diffInWeeks === 1 ? '' : 's'} ago`;
    }

    const diffInMonths = Math.floor(diffInDays / 30);
    if (diffInMonths < 12) {
        return `${diffInMonths} month${diffInMonths === 1 ? '' : 's'} ago`;
    }

    const diffInYears = Math.floor(diffInDays / 365);
    return `${diffInYears} year${diffInYears === 1 ? '' : 's'} ago`;
}

export function LiveCommentsSidebar({ jobId, jobType, className }: LiveCommentsSidebarProps) {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [commentCount, setCommentCount] = useState(0);
    const [unresolvedCount, setUnresolvedCount] = useState(0);

    useEffect(() => {
        if (isOpen) {
            document.body.classList.add('live-comments-sidebar-open');
        } else {
            document.body.classList.remove('live-comments-sidebar-open');
        }

        return () => {
            document.body.classList.remove('live-comments-sidebar-open');
        };
    }, [isOpen]);

    return (
        <TooltipProvider>
            <div style={{ display: 'none' }}>
                <LiveComments
                    jobId={jobId}
                    jobType={jobType}
                    onStatsChange={(total, unresolved) => {
                        setCommentCount(total);
                        setUnresolvedCount(unresolved);
                    }}
                />
            </div>

            <Sheet open={isOpen} onOpenChange={setIsOpen}>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <SheetTrigger asChild>
                            <Button
                                variant="outline"
                                size="sm"
                                className={cn(
                                    "h-10 gap-2.5 px-4 border-border/50 hover:border-border hover:shadow-md transition-all duration-200 bg-background/80 backdrop-blur-sm",
                                    "font-medium text-sm",
                                    unresolvedCount > 0 && "ring-1 ring-primary/20",
                                    className
                                )}
                            >
                                <MessageSquare className="h-4 w-4" />
                                <span className="hidden sm:inline">Comments</span>
                                {unresolvedCount > 0 && (
                                    <Badge
                                        className="h-5 px-2 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground border-primary shadow-sm"
                                    >
                                        {unresolvedCount}
                                    </Badge>
                                )}
                                <ChevronRight className="h-3 w-3 opacity-60" />
                            </Button>
                        </SheetTrigger>
                    </TooltipTrigger>
                    <TooltipContent
                        className="bg-popover border text-popover-foreground shadow-lg"
                        sideOffset={4}
                    >
                        <div className="text-center">
                            <p className="font-medium">Job Comments</p>
                            {commentCount > 0 ? (
                                <p className="text-xs text-muted-foreground mt-1">
                                    {commentCount} comment{commentCount !== 1 ? 's' : ''}
                                    {unresolvedCount > 0 && ` • ${unresolvedCount} unresolved`}
                                </p>
                            ) : (
                                <p className="text-xs text-muted-foreground mt-1">
                                    No comments yet
                                </p>
                            )}
                        </div>
                    </TooltipContent>
                </Tooltip>

                <SheetContent
                    side="right"
                    className="w-full sm:w-[480px] p-0 flex flex-col"
                >
                    <SheetHeader className="p-6 pb-4 border-b border-border/50">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <MessageSquare className="h-5 w-5 text-muted-foreground" />
                                <SheetTitle className="text-lg font-semibold">Comments</SheetTitle>
                                {commentCount > 0 && (
                                    <Badge variant="secondary" className="h-6 px-2">
                                        {commentCount}
                                    </Badge>
                                )}
                            </div>
                            {unresolvedCount > 0 && (
                                <div className="flex items-center gap-1 text-amber-600">
                                    <AlertCircle className="h-4 w-4" />
                                    <span className="text-sm font-medium">
                                        {unresolvedCount} unresolved
                                    </span>
                                </div>
                            )}
                        </div>
                    </SheetHeader>

                    <div className="flex-1 overflow-hidden">
                        <LiveComments
                            jobId={jobId}
                            jobType={jobType}
                            onStatsChange={() => { }}
                            scrollToBottom={isOpen}
                        />
                    </div>
                </SheetContent>
            </Sheet>
        </TooltipProvider>
    );
}

export function LiveComments({
    jobId,
    jobType,
    onStatsChange,
    scrollToBottom
}: LiveCommentsProps & {
    onStatsChange?: (totalComments: number, unresolvedCount: number) => void
}) {
    const router = useRouter();
    const [isClient, setIsClient] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const roomId = `job-${jobId}`;

    const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();

    const hasPublishableKey = !!(
        process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY
    );

    const initializeLiveblocks = useCallback(async () => {
        setError(null);
        try {
            if (typeof window === 'undefined') {
                return;
            }

            if (!hasPublishableKey) {
                throw new Error("Liveblocks Public Key is not configured.");
            }

        } catch (e: any) {
            setError(e.message || "Failed to initialize");
        }
    }, [hasPublishableKey, user, isAuthenticated, isAuthLoading]);

    useEffect(() => {
        setIsClient(true);
    }, []);

    useEffect(() => {
        if (isClient) {
            initializeLiveblocks();
        }
    }, [isClient, initializeLiveblocks]);

    if (!isClient || isAuthLoading) {
        return (
            <div className="flex flex-col h-full">
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-primary border-t-transparent"></div>
                </div>
            </div>
        );
    }

    if (!isAuthenticated || !user) {
        return (
            <div className="flex flex-col h-full">
                <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                    <MessageCircle className="h-12 w-12 text-muted-foreground/30 mb-4" />
                    <h3 className="font-medium text-lg mb-2">Sign in to view comments</h3>
                    <p className="text-sm text-muted-foreground mb-6">
                        Join the conversation and collaborate with your team
                    </p>
                    <Button type="button" onClick={() => router.push("/login")}>
                        Sign In
                    </Button>
                </div>
            </div>
        );
    }

    const liveblocksContext = getLiveBlocksContext();

    if (!liveblocksContext) {
        return (
            <div className="flex flex-col h-full">
                <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-primary border-t-transparent"></div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col h-full">
                <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                    <MessageCircle className="h-12 w-12 text-muted-foreground/30 mb-4" />
                    <h3 className="font-medium text-lg mb-2">Unable to load comments</h3>
                    <p className="text-sm text-destructive mb-6">{error}</p>
                    <Button variant="outline" onClick={initializeLiveblocks}>
                        <RotateCcw className="mr-2 h-4 w-4" /> Try Again
                    </Button>
                </div>
            </div>
        );
    }

    const displayName = user.firstName ?
        [user.firstName, user.lastName].filter(Boolean).join(" ") :
        user.name || user.email?.split('@')[0] || 'User';

    const userInfo = {
        id: user.id,
        name: displayName,
        email: user.email,
        avatar: user.image
    };

    const { RoomProvider } = liveblocksContext;

    return (
        <div className="flex flex-col h-full">
            <RoomProvider
                id={roomId}
                initialPresence={{}}
                initialStorage={{}}
                userInfo={{
                    id: userInfo.id,
                    name: userInfo.name,
                    avatar: userInfo.avatar
                }}
            >
                <LiveblocksCommentsContent
                    onStatsChange={onStatsChange}
                    scrollToBottom={scrollToBottom}
                />
            </RoomProvider>
        </div>
    );
}

function LiveblocksCommentsContent({
    onStatsChange,
    scrollToBottom
}: {
    onStatsChange?: (totalComments: number, unresolvedCount: number) => void
    scrollToBottom?: boolean
}) {
    const liveblocksContext = getLiveBlocksContext();
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const { useThreads, useCreateThread, useEditThreadMetadata } = liveblocksContext || {};
    const threadsResult = useThreads?.();
    const createThread = useCreateThread?.();
    const editThreadMetadata = useEditThreadMetadata?.();

    const threads = threadsResult?.threads || [];
    const isLoading = threadsResult?.isLoading || false;
    const error = threadsResult?.error || null;

    const unresolvedCount = threads.filter(thread => !thread.resolved).length;
    const commentCount = threads.length;

    useEffect(() => {
        onStatsChange?.(commentCount, unresolvedCount);
    }, [commentCount, unresolvedCount, onStatsChange]);

    useEffect(() => {
        if (scrollContainerRef.current && threads.length > 0) {
            const scrollContainer = scrollContainerRef.current;
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
        }
    }, [threads.length]);

    useEffect(() => {
        if (scrollToBottom && scrollContainerRef.current) {
            const scrollContainer = scrollContainerRef.current;
            setTimeout(() => {
                scrollContainer.scrollTop = scrollContainer.scrollHeight;
            }, 100);
        }
    }, [scrollToBottom]);

    if (!liveblocksContext) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-primary border-t-transparent"></div>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-primary border-t-transparent"></div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6">
                <div className="text-center py-8">
                    <p className="text-sm text-destructive">Error loading comments: {error.message}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            <style dangerouslySetInnerHTML={{ __html: threadStyles }} />

            {unresolvedCount === 0 && threads.length > 0 && (
                <div className="sticky top-0 z-10 mx-4 mt-4 p-3 bg-green-50 border border-green-200 rounded-lg shadow-sm">
                    <div className="flex items-center gap-2 text-green-700">
                        <Check className="h-4 w-4" />
                        <span className="text-sm font-medium">All threads resolved</span>
                    </div>
                </div>
            )}

            <div ref={scrollContainerRef} className="flex-1 overflow-y-auto">
                {threads.length > 0 ? (
                    <div className="p-4 space-y-6">
                        {threads.map((thread) => {
                            const isResolved = thread.resolved;

                            return (
                                <div key={thread.id} className={cn("transition-opacity duration-200", isResolved && "opacity-60")}>
                                    <Thread
                                        thread={thread}
                                        className="border border-border/40 rounded-lg live-comments-thread"
                                        overrides={{
                                            COMPOSER_PLACEHOLDER: "Write a comment...",
                                            COMPOSER_SUBMIT: "Send",
                                            COMPOSER_SEND_BUTTON_LABEL: "Send comment",
                                            COMPOSER_FILE_UPLOAD_BUTTON_LABEL: "Upload file",
                                            COMPOSER_EMOJI_PICKER_BUTTON: () => null,
                                            COMMENT_REACTION_BUTTON: () => null,
                                            COMMENT_MORE_BUTTON: () => null,
                                        }}
                                        onComposerSubmit={({ body }) => {
                                            if (thread.resolved && body && editThreadMetadata) {
                                                editThreadMetadata({
                                                    threadId: thread.id,
                                                    metadata: {
                                                        resolved: false
                                                    }
                                                });
                                            }
                                        }}
                                        uploadFiles={async (files: File[]) => {
                                            try {
                                                const { useUploadThing } = await import("~/lib/utils/uploadthing");
                                                return files.map(file => ({
                                                    url: URL.createObjectURL(file),
                                                    name: file.name,
                                                    size: file.size,
                                                    type: file.type
                                                }));
                                            } catch (error) {
                                                throw error;
                                            }
                                        }}
                                    />
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-16 text-center px-6">
                        <MessageCircle className="w-12 h-12 text-muted-foreground/30 mb-4" />
                        <h4 className="font-medium text-lg mb-2">No comments yet</h4>
                        <p className="text-sm text-muted-foreground">Start the conversation below</p>
                    </div>
                )}
            </div>

            <div className="border-t border-border/30 bg-muted/20 p-4 mt-auto">
                <div className="relative">
                    <Composer
                        className="border border-border/50 rounded-lg bg-background min-h-[60px] focus-within:border-primary/50"
                        overrides={{
                            EMOJI_PICKER_BUTTON: () => null,
                        }}
                        onSubmit={({ body }) => {
                            if (!body || (typeof body === 'object' && (!body.content || body.content.length === 0))) {
                                return;
                            }

                            createThread({
                                body: body
                            });
                        }}
                        uploadFiles={async (files: File[]) => {
                            try {
                                const { useUploadThing } = await import("~/lib/utils/uploadthing");
                                return files.map(file => ({
                                    url: URL.createObjectURL(file),
                                    name: file.name,
                                    size: file.size,
                                    type: file.type
                                }));
                            } catch (error) {
                                throw error;
                            }
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

