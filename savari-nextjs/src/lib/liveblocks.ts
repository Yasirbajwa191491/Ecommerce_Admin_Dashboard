import { createClient } from "@liveblocks/client";
import { createRoomContext } from "@liveblocks/react";

export const client = createClient({
    authEndpoint: "/api/liveblocks-auth",
    resolveUsers: async ({ userIds }: { userIds: string[] }) => {
        
        try {
            const response = await fetch('/api/liveblocks/resolve-users', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ userIds }),
                credentials: 'include', // Include cookies for authentication
            });


            if (response.ok) {
                const resolvedUsers = await response.json();
                
                const mappedUsers = resolvedUsers.map((user: any) => {
                    const result = {
                        name: user.name || 'Unknown User',
                        avatar: user.avatar
                    };
                    return result;
                });
                
                return mappedUsers;
            } else {
                const errorText = await response.text();
            }
        } catch (error) {
        }

        // Fallback to anonymous users
        return userIds.map((userId, index) => {
            const fallback = {
                name: `User ${index + 1}`,
                avatar: undefined
            };
            return fallback;
        });
    }
});

export type Presence = {
    cursor?: { x: number; y: number };
    lastSeen?: string;
    viewingJob?: string;
};

export type Storage = {};

export type UserMeta = {
    id: string;
    info: {
        name: string;
        avatar?: string;
        email?: string;
    };
};

let roomContext: any = null;
let contextCreationAttempted = false;

export function getLiveBlocksContext() {
    if (typeof window === 'undefined') {
        return null;
    }

    if (!roomContext && !contextCreationAttempted) {
        try {
            roomContext = createRoomContext<Presence, Storage, UserMeta>(client);
        } catch (e) {
            contextCreationAttempted = true;
            return null;
        }
    } else if (contextCreationAttempted && !roomContext) {
        return null;
    }
    return roomContext;
} 