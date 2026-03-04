"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "~/components/providers/auth-provider";
import { AvatarStack } from "~/components/ui/avatar-stack";
import { getLiveBlocksContext } from "~/lib/liveblocks";

interface JobPresenceProps {
    jobId: string;
    className?: string;
}

interface PresenceUser {
    id: string;
    name: string;
    avatar?: string;
    email?: string;
    isOnline: boolean;
    lastSeen?: Date;
}

interface RecentUser {
    id: string;
    name: string;
    avatar?: string;
    email?: string;
    lastSeen: Date;
    firstSeen: Date;
}

export function JobPresence({ jobId, className }: JobPresenceProps) {
    const [isClient, setIsClient] = useState(false);
    const { user, isAuthenticated } = useAuth();

    const roomId = `job-${jobId}`;
    const liveblocksContext = getLiveBlocksContext();

    useEffect(() => {
        setIsClient(true);
    }, []);

    const updatePresence = useCallback(() => {
        if (typeof window !== 'undefined') {
            return {
                lastSeen: new Date().toISOString(),
                viewingJob: jobId,
            };
        }
        return {};
    }, [jobId]);

    if (!isClient || !isAuthenticated || !user || !liveblocksContext) {
        return null;
    }

    const displayName = user.firstName ?
        [user.firstName, user.lastName].filter(Boolean).join(" ") :
        user.name || user.email?.split('@')[0] || 'User';

    const userInfo = {
        id: user.id,
        name: displayName,
        avatar: user.image,
        email: user.email
    };

    const { RoomProvider } = liveblocksContext;

    return (
        <RoomProvider
            id={roomId}
            initialPresence={updatePresence()}
            initialStorage={{}}
            userInfo={{
                id: userInfo.id,
                name: userInfo.name,
                avatar: userInfo.avatar,
                email: userInfo.email
            }}
        >
            <JobPresenceContent className={className} />
        </RoomProvider>
    );
}

function JobPresenceContent({ className }: { className?: string }) {
    const liveblocksContext = getLiveBlocksContext();
    const [presenceUsers, setPresenceUsers] = useState<PresenceUser[]>([]);
    const recentUsersRef = useRef<Map<string, RecentUser>>(new Map());

    const { useOthers, useSelf, useUpdateMyPresence } = liveblocksContext || {};

    const others = useOthers?.() || [];
    const self = useSelf?.();
    const updateMyPresence = useUpdateMyPresence?.();

    // Update presence periodically to show we're still active
    useEffect(() => {
        if (!updateMyPresence) return;

        // Initial presence update
        updateMyPresence({
            lastSeen: new Date().toISOString(),
        });

        const interval = setInterval(() => {
            updateMyPresence({
                lastSeen: new Date().toISOString(),
            });
        }, 30000); // Update every 30 seconds

        // Update on visibility change and focus
        const handleVisibilityChange = () => {
            if (!document.hidden) {
                updateMyPresence({
                    lastSeen: new Date().toISOString(),
                });
            }
        };

        const handleFocus = () => {
            updateMyPresence({
                lastSeen: new Date().toISOString(),
            });
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleFocus);

        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', handleFocus);
        };
    }, [updateMyPresence]);

    // Calculate presence users with persistent offline tracking
    useEffect(() => {
        const allUsers: PresenceUser[] = [];
        const currentlyActiveIds = new Set<string>();
        const now = new Date();

        // Process currently connected users
        others.forEach((other) => {
            if (other.info) {
                currentlyActiveIds.add(other.id);
                const lastSeenStr = other.presence?.lastSeen;
                const lastSeen = lastSeenStr ? new Date(lastSeenStr) : new Date();
                const isOnline = lastSeen ? (Date.now() - lastSeen.getTime()) < 120000 : false;

                // Update recent users cache
                const existingUser = recentUsersRef.current.get(other.id);
                recentUsersRef.current.set(other.id, {
                    id: other.id,
                    name: other.info.name || 'Unknown User',
                    avatar: other.info.avatar,
                    email: other.info.email,
                    lastSeen,
                    firstSeen: existingUser?.firstSeen || now,
                });

                allUsers.push({
                    id: other.id,
                    name: other.info.name || 'Unknown User',
                    avatar: other.info.avatar,
                    email: other.info.email,
                    isOnline,
                    lastSeen,
                });
            }
        });

        // Add self if present
        if (self?.info) {
            currentlyActiveIds.add(self.id);

            const existingUser = recentUsersRef.current.get(self.id);
            recentUsersRef.current.set(self.id, {
                id: self.id,
                name: self.info.name || 'You',
                avatar: self.info.avatar,
                email: self.info.email,
                lastSeen: now,
                firstSeen: existingUser?.firstSeen || now,
            });

            allUsers.push({
                id: self.id,
                name: self.info.name || 'You',
                avatar: self.info.avatar,
                email: self.info.email,
                isOnline: true,
            });
        }

        // Add recently seen users who are no longer connected but should still be shown as offline
        recentUsersRef.current.forEach((recentUser, userId) => {
            if (!currentlyActiveIds.has(userId)) {
                // Show as offline if they were seen within the last 15 minutes
                const timeSinceLastSeen = now.getTime() - recentUser.lastSeen.getTime();
                if (timeSinceLastSeen < 15 * 60 * 1000) { // 15 minutes
                    allUsers.push({
                        id: recentUser.id,
                        name: recentUser.name,
                        avatar: recentUser.avatar,
                        email: recentUser.email,
                        isOnline: false,
                        lastSeen: recentUser.lastSeen,
                    });
                } else {
                    // Remove from cache if too old
                    recentUsersRef.current.delete(userId);
                }
            }
        });

        // Remove duplicates and sort by online status first, then by last seen
        const uniqueUsers = Array.from(
            new Map(allUsers.map(user => [user.id, user])).values()
        );

        uniqueUsers.sort((a, b) => {
            if (a.isOnline && !b.isOnline) return -1;
            if (!a.isOnline && b.isOnline) return 1;
            if (a.lastSeen && b.lastSeen) {
                return b.lastSeen.getTime() - a.lastSeen.getTime();
            }
            return 0;
        });

        setPresenceUsers(uniqueUsers);
    }, [others, self]);

    if (!liveblocksContext || presenceUsers.length === 0) {
        return null;
    }

    return (
        <AvatarStack
            users={presenceUsers}
            maxVisible={4}
            size="sm"
            className={className}
        />
    );
} 