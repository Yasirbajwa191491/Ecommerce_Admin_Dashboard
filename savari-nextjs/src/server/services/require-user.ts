import type { InferSelectModel } from "drizzle-orm";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "~/db/drizzle";
import { operator, user as userTable } from "~/db/schema/auth-schema";
import { auth } from "~/lib/auth/auth";
type User = InferSelectModel<typeof userTable>;

// Simple in-memory cache for the current request
let adminUserCache: User | null = null;
let adminUserIdCache: string | null = null;
let userUserCache: User | null = null;
let userUserIdCache: string | null = null;

// Savari Admin  
export async function getAdminSessionOrThrow() {
    const session = await auth.api.getSession({ headers: await headers() as Headers });
    if (!session?.user) throw new Error("Unauthorized");
    if (adminUserCache && adminUserIdCache === session.user.id) return adminUserCache;
    const [dbUser] = await db.select().from(userTable).where(eq(userTable.id, session.user.id));
    if (!dbUser || dbUser.role !== "savari_admin") throw new Error("Unauthorized");
    adminUserCache = dbUser;
    adminUserIdCache = session.user.id;
    return dbUser;
}


export async function getAllOperatorsForAdmin() {
    await getAdminSessionOrThrow();
    return db.select().from(operator);
}


// Savari User
export async function getUserSessionOrThrow() {
    const session = await auth.api.getSession({ headers: await headers() as Headers });
    if (!session?.user) throw new Error("Unauthorized");
    if (userUserCache && userUserIdCache === session.user.id) return userUserCache;
    const [dbUser] = await db.select().from(userTable).where(eq(userTable.id, session.user.id));
    if (!dbUser) throw new Error("Unauthorized");
    userUserCache = dbUser;
    userUserIdCache = session.user.id;
    return dbUser;
}

export async function getCurrentOperatorIdForUser(): Promise<string | null> {
    try {
        // Get the session first
        const session = await auth.api.getSession({
            headers: await headers() as Headers
        });

        // Return null quietly if no session (expected during prefetching/public access)
        if (!session?.user?.id) {
            return null;
        }

        // Type assertion for the user object
        type SessionUser = {
            id: string;
            activeOperatorId?: string | null;
            cacheHash?: string;
        };

        const currentUser = session.user as SessionUser;

        // ALWAYS query the database to get the most up-to-date operator ID
        // This prevents race conditions during operator switching
        const [userData] = await db.select({
            activeOperatorId: userTable.activeOperatorId
        })
            .from(userTable)
            .where(eq(userTable.id, currentUser.id));

        if (!userData) {
            return null;
        }

        const dbActiveOperatorId = userData.activeOperatorId;

        // If database has a different operator ID than session, prefer database
        if (dbActiveOperatorId && dbActiveOperatorId !== currentUser.activeOperatorId) {
            // Log this for debugging operator switching issues
            if (process.env.NODE_ENV === 'development') {
            }
        }

        return dbActiveOperatorId ?? null;

    } catch (error) {
        // Only log significant errors, not expected auth failures
        if (error instanceof Error && !error.message.includes('session')) {
        }
        return null;
    }
}