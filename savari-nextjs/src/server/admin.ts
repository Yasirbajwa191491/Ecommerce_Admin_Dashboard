"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "~/db/drizzle";
import { member, operator, user } from "~/db/schema/auth-schema";
import { auth } from "~/lib/auth/auth";

export interface AdminDashboardStats {
    totalOperators: number;
    totalUsers: number;
    activeUsers: number;
    securityAlerts: number;
    recentActivity: {
        id: string;
        type: "info" | "success" | "warning" | "error";
        message: string;
        timestamp: Date;
    }[];
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStats> {
    const session = await auth.api.getSession({
        headers: await headers()
    });

    if (!session?.user) {
        throw new Error("Unauthorized");
    }

    // Check if user is admin
    const [dbUser] = await db.select().from(user).where(eq(user.id, session.user.id));
    if (!dbUser || dbUser.role !== "savari_admin") {
        throw new Error("Unauthorized");
    }

    try {
        // Get total operators
        const operators = await db.select({ count: operator.id }).from(operator);
        const totalOperators = operators.length;

        // Get total users
        const users = await db.select({ count: user.id }).from(user);
        const totalUsers = users.length;

        // Get active users (users with at least one membership)
        const activeUsersResult = await db
            .selectDistinct({ userId: member.userId })
            .from(member);
        const activeUsers = activeUsersResult.length;

        // Mock recent activity for now
        const recentActivity = [
            {
                id: "1",
                type: "info" as const,
                message: `System has ${totalOperators} operators and ${totalUsers} users`,
                timestamp: new Date(Date.now() - 1000 * 60 * 30), // 30 minutes ago
            },
            {
                id: "2",
                type: "success" as const,
                message: "Admin dashboard accessed successfully",
                timestamp: new Date(),
            },
        ];

        return {
            totalOperators,
            totalUsers,
            activeUsers,
            securityAlerts: 0, // Mock for now
            recentActivity,
        };
    } catch (error) {
        throw new Error("Failed to fetch dashboard stats");
    }
} 