// app/actions/operator.ts
"use server";

import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "~/db/drizzle";
import { member, operator, user } from "~/db/schema/auth-schema";
import { auth } from "~/lib/auth/auth";
import { cacheUser, invalidateUserCache } from "~/lib/utils/cache";
import { getUserSessionOrThrow } from "./services/require-user";

export type OperatorList = {
    id: string;
    name: string;
    slug: string | null; // ✅ Allow null
    logo?: string | null;
    plan?: string | null;
    createdAt?: Date;
};
export interface Member {
    id: string;
    name: string | null; // Allow null for name
    email: string | null;
    role: string | null; // Allow null for role
    createdAt?: Date;
    status?: string | null; // Allow null for status
}


export async function getOperatorMembers(operatorId: string): Promise<Member[]> {
    const session = await auth.api.getSession({
        headers: await headers()
    });

    if (!session?.user) {
        return []; // Return empty array if no session
    }

    // Check if user is a member of the operator or a Savari admin
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.user.id));
    if (!dbUser) {
        return [];
    }

    const isMember = await db.select()
        .from(member)
        .where(and(
            eq(member.userId, dbUser.id),
            eq(member.operatorId, operatorId)
        ));

    if (dbUser.role !== "savari_admin" && isMember.length === 0) {
        throw new Error("Unauthorized - not a member of this operator");
    }

    // First get all members for this operator
    const members = await db.select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: member.role,
        createdAt: member.createdAt,
        status: member.status,
    })
        .from(member)
        .innerJoin(user, eq(member.userId, user.id))
        .where(eq(member.operatorId, operatorId));

    // For each member, get all their operator IDs
    const membersWithOperatorIds = await Promise.all(
        members.map(async (memberData) => {
            // Get all operators this member belongs to
            const memberOperators = await db.select({
                operatorId: member.operatorId,
            })
                .from(member)
                .where(eq(member.userId, memberData.id));

            return {
                ...memberData,
                operatorIds: memberOperators.map(op => op.operatorId),
            };
        })
    );

    return membersWithOperatorIds;
}

// Client-friendly data fetching
export async function getClientOperatorData() {
    try {
        const authUser = await getUserSessionOrThrow();

        // Single optimized query to get operators and active operator in one go
        const operators = await db
            .select({
                id: operator.id,
                name: operator.name,
                slug: operator.slug,
                logo: operator.logo,
                plan: operator.plan,
                createdAt: operator.createdAt,
                currency: operator.currency,
                // Add isActive flag to avoid separate query
                isActive: sql<boolean>`${operator.id} = ${authUser.activeOperatorId}`,
            })
            .from(operator)
            .innerJoin(member, eq(member.operatorId, operator.id))
            .where(eq(member.userId, authUser.id))
            .orderBy(sql`${operator.id} = ${authUser.activeOperatorId} DESC`); // Active operator first

        // Find active operator from result (already ordered)
        const activeOperator = operators.find(op => op.isActive) || null;

        // Only update active operator if none exists and we have operators
        if (!activeOperator && operators.length > 0 && !authUser.activeOperatorId) {
            const firstOperatorId = operators[0]!.id;

            // Update in background without blocking response
            db.update(user)
                .set({ activeOperatorId: firstOperatorId })
                .where(eq(user.id, authUser.id))
                .then(() => {
                })
                .catch((error) => {
                });

            // Return first operator as active immediately
            return {
                operators: operators.map(op => ({ ...op, isActive: undefined })), // Clean up isActive flag
                activeOperator: { ...operators[0]!, isActive: undefined },
                error: null,
            };
        }

        return {
            operators: operators.map(op => ({ ...op, isActive: undefined })), // Clean up isActive flag
            activeOperator,
            error: null,
        };
    } catch (error) {
        return {
            operators: [],
            activeOperator: null,
            error: error instanceof Error ? error.message : "Failed to load operators",
        };
    }
}

// Existing functions remain unchanged but are exported for server use
export async function listOperators(): Promise<OperatorList[]> {
    return (await getClientOperatorData()).operators;
}


export async function setActiveOperatorForUser(operatorId: string) {
    try {
        // 1. Get authenticated user session
        const session = await auth.api.getSession({
            headers: await headers() as Headers
        });

        if (!session?.user?.id) {
            throw new Error("Unauthorized");
        }
        // Early return if already the active operator


        // 2. Verify membership exists
        const [membership] = await db.select()
            .from(member)
            .where(and(
                eq(member.userId, session.user.id),
                eq(member.operatorId, operatorId)
            ))
            .limit(1);

        if (!membership) {
            throw new Error("User is not a member of the specified operator");
        }

        // 3. Update user's active operator in database
        const [updatedUser] = await db.update(user)
            .set({
                activeOperatorId: operatorId,
                updatedAt: new Date()
            })
            .where(eq(user.id, session.user.id))
            .returning();

        if (!updatedUser) {
            throw new Error("Failed to update active operator");
        }
        invalidateUserCache(session.user.id);
        // 4. Update session data
        const newCacheHash = cacheUser({
            id: updatedUser.id,
            name: updatedUser.name,
            firstName: updatedUser.firstName || "",
            lastName: updatedUser.lastName || "",
            email: updatedUser.email,
            activeOperatorId: operatorId,
            emailVerified: updatedUser.emailVerified,
            image: updatedUser.image
        });

        // 5. Return updated session data
        return {
            success: true,
            operatorId,
            sessionData: {
                user: {
                    ...session.user,
                    activeOperatorId: operatorId,
                    cacheHash: newCacheHash
                },
                session: session.session
            }
        };

    } catch (error) {
        throw error; // Re-throw for the caller to handle
    }
}

export const getAllOperators = async () => {
    const session = await auth.api.getSession({
        headers: await headers()
    });

    if (!session?.user) {
        throw new Error("Unauthorized");
    }

    // Fetch user from DB to get the role
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.user.id));
    if (!dbUser || dbUser.role !== "savari_admin") {
        throw new Error("Unauthorized");
    }

    return db.select().from(operator);
};

export async function createOperator(data: {
    name: string;
    slug: string;
    domain?: string;
    logo?: string;
    createdAt?: string;
    countryCode?: string;
    currency?: string;
    timeZone?: string;
}) {
    const session = await auth.api.getSession({
        headers: await headers()
    });

    if (!session?.user) {
        throw new Error("Unauthorized");
    }

    // Fetch user from DB to get the role
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.user.id));
    if (!dbUser || dbUser.role !== "savari_admin") {
        throw new Error("Unauthorized");
    }

    if (!data.countryCode || !data.currency) {
        throw new Error("Country and currency are required");
    }

    try {
        await db.insert(operator).values({
            ...data,
            id: crypto.randomUUID(),
            createdBy: dbUser.id,
            createdAt: data.createdAt ? new Date(data.createdAt) : undefined,
            countryCode: data.countryCode,
            currency: data.currency,
            timeZone: data.timeZone,
        });
        return { success: true };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
    }
}

export const isOperatorSlugTaken = async (slug: string): Promise<boolean> => {
    const existing = await db.select().from(operator).where(eq(operator.slug, slug));
    return existing.length > 0;
};

export async function updateOperator(id: string, data: {
    name: string;
    slug: string;
    domain?: string;
    logo?: string;
    createdAt?: string;
    countryCode?: string;
    currency?: string;
    timeZone?: string;
}) {
    const session = await auth.api.getSession({
        headers: await headers()
    });
    if (!session?.user) {
        throw new Error("Unauthorized");
    }
    // Fetch user from DB to get the role
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.user.id));
    if (!dbUser || dbUser.role !== "savari_admin") {
        throw new Error("Unauthorized");
    }
    try {
        await db.update(operator).set({
            ...data,
            createdAt: data.createdAt ? new Date(data.createdAt) : undefined,
        }).where(eq(operator.id, id));
        return { success: true };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
    }
}

export async function deleteOperator(id: string) {
    const session = await auth.api.getSession({
        headers: await headers()
    });
    if (!session?.user) {
        throw new Error("Unauthorized");
    }
    // Fetch user from DB to get the role
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.user.id));
    if (!dbUser || dbUser.role !== "savari_admin") {
        throw new Error("Unauthorized");
    }
    try {
        await db.delete(operator).where(eq(operator.id, id));
        return { success: true };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
    }
}



export async function getPublicOperatorById(operatorId: string) {
    try {
        const [operatorData] = await db.select({
            id: operator.id,
            name: operator.name,
            slug: operator.slug,
            logo: operator.logo,
            domain: operator.domain,
            countryCode: operator.countryCode,
            currency: operator.currency,
            timeZone: operator.timeZone,
            createdAt: operator.createdAt,
        })
            .from(operator)
            .where(eq(operator.id, operatorId))
            .limit(1);

        return operatorData || null;
    } catch (error) {
        return null;
    }
}