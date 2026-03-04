// src/server/users.ts
"use server"

import { and, eq, inArray, ne } from "drizzle-orm";
import { nanoid } from 'nanoid';
import { headers } from 'next/headers';
import { PasswordResetEmail } from '~/components/features/email/forgot-password';
import { db } from "~/db/drizzle";
import { account, member, passwordResetToken, session, user } from "~/db/schema/auth-schema";

import { auth } from "~/lib/auth/auth";
import { deleteLogo } from '~/server/services/file-upload';
import { sendEmail } from './services/email';
import { getUserSessionOrThrow } from './services/require-user';

// Helper function to generate random ID
const rateLimiter = new Map<string, number[]>();

// Rate limiting configuration
const RATE_LIMIT_WINDOW = 3600000; // 1 hour in milliseconds
const MAX_ATTEMPTS = 10; // Maximum attempts per email per hour

// Helper function to clean up expired rate limit entries
const cleanupRateLimit = () => {
    const now = Date.now();
    for (const [key, attempts] of rateLimiter.entries()) {
        const validAttempts = attempts.filter(time => now - time < RATE_LIMIT_WINDOW);
        if (validAttempts.length === 0) {
            rateLimiter.delete(key);
        } else {
            rateLimiter.set(key, validAttempts);
        }
    }
};

// Helper function to check if a user has admin privileges
const hasAdminPrivileges = async (userId: string): Promise<boolean> => {
    // Check global role first
    const [userRecord] = await db.select({ role: user.role })
        .from(user)
        .where(eq(user.id, userId));

    // If user has global admin/owner role, return true
    if (userRecord?.role === "savari_admin" ||
        userRecord?.role === "admin" ||
        userRecord?.role === "owner") {
        return true;
    }

    // Check operator-specific roles
    const memberRecords = await db.select({ role: member.role })
        .from(member)
        .where(eq(member.userId, userId));

    // Return true if user has admin/owner role in any operator
    return memberRecords.some(record =>
        record.role === "admin" || record.role === "owner"
    );
};

export const requestPasswordReset = async (email: string) => {
    try {
        // Clean up expired rate limit entries periodically
        cleanupRateLimit();

        // Check rate limit for this email
        const rateLimitKey = `reset_${email.toLowerCase()}`;
        const now = Date.now();
        const attempts = rateLimiter.get(rateLimitKey) ?? [];
        const recentAttempts = attempts.filter(time => now - time < RATE_LIMIT_WINDOW);

        // If too many attempts, reject the request
        if (recentAttempts.length >= MAX_ATTEMPTS) {
            const oldestAttempt = Math.min(...recentAttempts);
            const timeUntilReset = Math.ceil((oldestAttempt + RATE_LIMIT_WINDOW - now) / 60000); // minutes

            return {
                success: false,
                message: `Too many reset attempts. Please try again in ${timeUntilReset} minutes.`
            };
        }

        // Record this attempt
        rateLimiter.set(rateLimitKey, [...recentAttempts, now]);
        // Find user by email
        const [foundUser] = await db.select().from(user).where(eq(user.email, email));

        if (!foundUser) {
            // Return error when user not found
            return { success: false, message: "No account found with this email address" };
        }

        // SAVW-123 FIX: Invalidate all existing password reset tokens for this user
        // This ensures only the latest token is valid, fixing the security vulnerability
        await db.delete(passwordResetToken).where(eq(passwordResetToken.userId, foundUser.id));

        // Generate token and expiration (1 hour from now)
        const token = nanoid(32);
        const expiresAt = new Date(Date.now() + 3600 * 1000); // 1 hour

        // Store token in database
        await db.insert(passwordResetToken).values({
            id: nanoid(),
            userId: foundUser.id,
            token,
            expiresAt,
        });

        // Send email
        const resetLink = `${process.env.BETTER_AUTH_URL}/reset-password?token=${token}`;
        const emailResult = await sendEmail({
            to: email,
            subject: "Reset your Savari password",
            html: PasswordResetEmail({ resetLink }),
        });

        if (!emailResult.success) {
            return { success: false, message: "Failed to send reset email" };
        }

        return { success: true, message: "If this email is registered, you will receive a reset link" };
    } catch (error) {
        return { success: false, message: "An error occurred while processing your request" };
    }
};

export const resetPassword = async (token: string, newPassword: string) => {
    try {
        // Find token in database
        const [tokenRecord] = await db.select().from(passwordResetToken).where(eq(passwordResetToken.token, token));

        if (!tokenRecord) {
            return { success: false, message: "Invalid or expired reset token" };
        }

        // Check if token is expired
        if (new Date() > tokenRecord.expiresAt) {
            await db.delete(passwordResetToken).where(eq(passwordResetToken.id, tokenRecord.id));
            return { success: false, message: "Reset token has expired" };
        }
        const ctx = await auth.$context;

        // Hash the new password
        const hashedPassword = await ctx.password.hash(newPassword);

        // ✅ Correctly update user's password using Better Auth's internal adapter
        await ctx.internalAdapter.updatePassword(tokenRecord.userId, hashedPassword);
        //(you can also use your orm directly)
        // Delete the used token
        await db.delete(passwordResetToken).where(eq(passwordResetToken.id, tokenRecord.id));


        return { success: true, message: "Password reset successfully" };
    } catch (error) {
        return { success: false, message: "Failed to reset password" };
    }
};
export const SignIn = async (email: string, password: string) => {

    try {
        await auth.api.signInEmail({
            body: {
                email,
                password,
            }
        })
        return { success: true, message: "Signed in successfully" }
    } catch (error) {
        const e = error as Error
        return { success: false, message: e.message || "Failed to sign in" }
    }
}

export const SignUp = async (email: string, password: string, firstName: string, lastName?: string) => {
    try {
        // Combine firstName and lastName into name field for primary use
        const name = lastName ? `${firstName} ${lastName}`.trim() : firstName;

        const result = await auth.api.signUpEmail({
            body: {
                email,
                password,
                name, // Use the combined name as primary field
            }
        });

        // After successful signup, also populate firstName and lastName fields for future use
        if (result?.user?.id) {
            try {
                await db.update(user)
                    .set({
                        firstName: firstName,
                        lastName: lastName || null,
                        updatedAt: new Date()
                    })
                    .where(eq(user.id, result.user.id));
            } catch (dbError) {
                // Don't fail the signup process for this
            }
        }

        return { success: true, message: "Signed up successfully", ...result };
    } catch (error) {
        const e = error as Error
        return { success: false, message: e.message || "Failed to sign up" }
    }
}

export const getUserRole = async () => {
    try {
        const currentUser = await getUserSessionOrThrow();

        // Get user role from database
        const [userRecord] = await db
            .select({ role: user.role })
            .from(user)
            .where(eq(user.id, currentUser.id));

        return { role: userRecord?.role || null };
    } catch (error) {
        return { role: null };
    }
};

// Update user name
export const updateUserName = async (userId: string, firstName: string, lastName: string) => {
    try {
        // Get current user session to verify authorization
        const currentUser = await getUserSessionOrThrow();

        // Check if current user has admin privileges or is updating their own profile
        const isAdmin = await hasAdminPrivileges(currentUser.id);

        if (currentUser.id !== userId && !isAdmin) {
            return { success: false, message: "Unauthorized to update this user" };
        }

        // Combine first and last name
        const fullName = `${firstName} ${lastName}`.trim();

        // Update user name in database
        await db.update(user)
            .set({
                name: fullName,
                updatedAt: new Date()
            })
            .where(eq(user.id, userId));

        return { success: true, message: "Name updated successfully" };
    } catch (error) {
        return { success: false, message: "Failed to update user name" };
    }
};

// Update user password (for member edit form)
export const updateUserPassword = async (userId: string, newPassword: string) => {
    try {
        // Get current user session to verify authorization
        const currentUser = await getUserSessionOrThrow();

        // Check if user is updating their own password (always allowed)
        if (currentUser.id === userId) {
            const ctx = await auth.$context;
            const hashedPassword = await ctx.password.hash(newPassword);
            await ctx.internalAdapter.updatePassword(userId, hashedPassword);
            return { success: true, message: "Password updated successfully" };
        }

        // If not updating own password, check for admin privileges
        // 1. Check global role
        const [userRecord] = await db.select({ role: user.role }).from(user).where(eq(user.id, currentUser.id));
        const isGlobalAdmin = userRecord?.role === "savari_admin" || userRecord?.role === "admin" || userRecord?.role === "owner";

        if (isGlobalAdmin) {
            // Global admins can update any password
            const ctx = await auth.$context;
            const hashedPassword = await ctx.password.hash(newPassword);
            await ctx.internalAdapter.updatePassword(userId, hashedPassword);
            return { success: true, message: "Password updated successfully" };
        }

        // 2. If not global admin, check operator-specific role
        // Get the user's active operator
        const [activeOperatorRecord] = await db.select({ activeOperatorId: user.activeOperatorId })
            .from(user)
            .where(eq(user.id, currentUser.id));

        if (!activeOperatorRecord?.activeOperatorId) {
            return { success: false, message: "No active operator selected" };
        }

        // Check if current user has admin privileges in the active operator
        const [memberRecord] = await db.select({ role: member.role })
            .from(member)
            .where(
                and(
                    eq(member.userId, currentUser.id),
                    eq(member.operatorId, activeOperatorRecord.activeOperatorId)
                )
            );

        const isOperatorAdmin = memberRecord?.role === "admin" || memberRecord?.role === "owner";

        if (!isOperatorAdmin) {
            return { success: false, message: "Unauthorized to update this user's password" };
        }

        // Update the password
        const ctx = await auth.$context;
        const hashedPassword = await ctx.password.hash(newPassword);
        await ctx.internalAdapter.updatePassword(userId, hashedPassword);

        return { success: true, message: "Password updated successfully" };
    } catch (error) {
        return { success: false, message: "Failed to update password" };
    }
};

// Update user role globally (no operator context)
export const updateUserRole = async (userId: string, newRole: "admin" | "member" | "owner") => {
    try {
        // Get current user session to verify authorization
        const currentUser = await getUserSessionOrThrow();

        // Define allowed roles
        const allowedRoles = ["admin", "member", "owner"] as const;

        // Validate the new role
        if (!allowedRoles.includes(newRole)) {
            return { success: false, message: "Invalid role specified" };
        }

        // Check if current user is admin based on user.role
        const [currentUserData] = await db.select({ role: user.role })
            .from(user)
            .where(eq(user.id, currentUser.id));

        // Only allow admins or owners to change roles
        const isAdmin = currentUserData?.role === "admin" ||
            currentUserData?.role === "owner" ||
            currentUserData?.role === "savari_admin";

        if (!isAdmin) {
            return { success: false, message: "Unauthorized to change user roles" };
        }

        await db.update(user)
            .set({
                role: newRole,
                updatedAt: new Date()
            })
            .where(eq(user.id, userId));

        return { success: true, message: "Role updated successfully" };
    } catch (error) {
        return { success: false, message: "Failed to update user role" };
    }
};

export const updateUserOperators = async (userId: string, operatorIds: string[]) => {
    try {
        // Get current user session to verify authorization
        const currentUser = await getUserSessionOrThrow();

        // Check if current user is admin based on user.role instead of member.role
        const [currentUserData] = await db.select({ role: user.role })
            .from(user)
            .where(eq(user.id, currentUser.id));

        const isAdmin = currentUserData?.role === "admin" || currentUserData?.role === "savari_admin" || currentUserData?.role === "owner";

        if (!isAdmin) {
            return { success: false, message: "Unauthorized to update user operators" };
        }

        // Get current operator assignments for this user
        const currentAssignments = await db.select()
            .from(member)
            .where(eq(member.userId, userId));

        const currentOperatorIds = currentAssignments.map(a => a.operatorId);

        // Operators to add (in operatorIds but not in currentOperatorIds)
        const operatorsToAdd = operatorIds.filter(id => !currentOperatorIds.includes(id));

        // Operators to remove (in currentOperatorIds but not in operatorIds)
        const operatorsToRemove = currentOperatorIds.filter(id => !operatorIds.includes(id));

        // Add new operators
        for (const opId of operatorsToAdd) {
            await db.insert(member).values({
                id: crypto.randomUUID(),
                operatorId: opId,
                userId: userId,
                appId: "tms"
            });
        }

        // Remove operators no longer assigned
        if (operatorsToRemove.length > 0) {
            await db.delete(member)
                .where(and(
                    eq(member.userId, userId),
                    inArray(member.operatorId, operatorsToRemove)
                ));
        }

        return { success: true, message: "User operators updated successfully" };
    } catch (error) {
        return { success: false, message: "Failed to update user operators" };
    }
};

// Update member role for a specific operator
export const updateMemberRole = async (userId: string, operatorId: string, newRole: "admin" | "member" | "owner" | "driver") => {
    try {
        // Get current user session to verify authorization
        const currentUser = await getUserSessionOrThrow();

        // Define allowed roles
        const allowedRoles = ["admin", "member", "owner", "driver"] as const;

        // Validate the new role
        if (!allowedRoles.includes(newRole as any)) {
            return { success: false, message: "Invalid role specified" };
        }

        // Check if current user has admin/owner privileges in THIS SPECIFIC operator
        const [currentUserMemberData] = await db.select({ role: member.role })
            .from(member)
            .where(
                and(
                    eq(member.userId, currentUser.id),
                    eq(member.operatorId, operatorId)
                )
            );

        // Check if user is a global savari_admin
        const [currentUserData] = await db.select({ role: user.role })
            .from(user)
            .where(eq(user.id, currentUser.id));

        // Only allow admins or owners to change roles
        const isGlobalAdmin = currentUserData?.role === "savari_admin";
        const isOperatorAdmin = currentUserMemberData?.role === "admin" ||
            currentUserMemberData?.role === "owner";

        if (!isGlobalAdmin && !isOperatorAdmin) {
            return { success: false, message: "Unauthorized to change member roles" };
        }

        // Check if the member record exists
        const memberRecord = await db.select()
            .from(member)
            .where(
                and(
                    eq(member.userId, userId),
                    eq(member.operatorId, operatorId)
                )
            );

        if (!memberRecord || memberRecord?.length === 0) {
            return { success: false, message: "Member record not found" };
        }

        // Update role in the member table for the specific operator
        await db.update(member)
            .set({
                role: newRole
            })
            .where(
                and(
                    eq(member.userId, userId),
                    eq(member.operatorId, operatorId)
                )
            );

        return { success: true, message: "Member role updated successfully" };
    } catch (error) {
        return { success: false, message: "Failed to update member role", error: error instanceof Error ? error.message : String(error) };
    }
};

// Update member status for a specific operator
export const updateMemberStatus = async (userId: string, operatorId: string, status: string) => {
    try {
        // Get current user session to verify authorization
        const currentUser = await getUserSessionOrThrow();

        // Check if current user is admin based on user.role (global role)
        const [userRecord] = await db.select({ role: user.role })
            .from(user)
            .where(eq(user.id, currentUser.id));

        // Check if current user has admin/owner privileges in this specific operator
        const [memberRecord] = await db.select({ role: member.role })
            .from(member)
            .where(
                and(
                    eq(member.userId, currentUser.id),
                    eq(member.operatorId, operatorId)
                )
            );

        // Check authorization based on both global role and operator-specific role
        const isGlobalAdmin = userRecord?.role === "savari_admin";
        const isOperatorAdmin = memberRecord?.role === "admin" || memberRecord?.role === "owner";

        if (!isGlobalAdmin && !isOperatorAdmin) {
            return { success: false, message: "Unauthorized to update member status" };
        }

        // Check if the target member record exists
        const targetMemberRecord = await db.select()
            .from(member)
            .where(
                and(
                    eq(member.userId, userId),
                    eq(member.operatorId, operatorId)
                )
            );

        if (!targetMemberRecord || targetMemberRecord.length === 0) {
            return { success: false, message: "Member record not found" };
        }

        // Update status in the member table for the specific operator
        await db.update(member)
            .set({
                status: status.toLowerCase() // Convert UI status to DB status
            })
            .where(
                and(
                    eq(member.userId, userId),
                    eq(member.operatorId, operatorId)
                )
            );

        return { success: true, message: "Member status updated successfully" };
    } catch (error) {
        return { success: false, message: "Failed to update member status", error: error instanceof Error ? error.message : String(error) };
    }
};

// Get current user's member role for a specific operator
export const getCurrentUserMemberRole = async (operatorId: string) => {
    try {
        // Get current user session
        const currentUser = await getUserSessionOrThrow();

        // Check if user is savari_admin (global role)
        const [userRecord] = await db.select({ role: user.role })
            .from(user)
            .where(eq(user.id, currentUser.id));

        // If user is savari_admin, they have all permissions
        if (userRecord?.role === "savari_admin") {
            return { role: "savari_admin" };
        }

        // Get member role for current user in the specified operator
        const [memberRecord] = await db.select({ role: member.role })
            .from(member)
            .where(
                and(
                    eq(member.userId, currentUser.id),
                    eq(member.operatorId, operatorId)
                )
            );

        // If user has a global admin/owner role, use that if member role is less privileged
        if (userRecord?.role === "admin" || userRecord?.role === "owner") {
            // Return the higher privileged role between user role and member role
            return { role: userRecord.role };
        }

        return { role: memberRecord?.role || null };
    } catch (error) {
        return { role: null };
    }
};

export async function updateUserProfile(userId: string, data: { firstName?: string; lastName?: string; image?: string }) {


    // ✅ Enforce authorization
    const currentUser = await getUserSessionOrThrow();
    if (userId !== currentUser.id) {
        return { success: false, message: "Unauthorized to update this profile." };
    }
    const name = [data.firstName, data.lastName].filter(Boolean).join(' ').trim();
    if (data.firstName && (data.firstName.length < 2 || data.firstName.length > 50)) {
        return { success: false, message: 'First name must be 2-50 characters.' };
    }
    if (data.lastName && (data.lastName.length < 2 || data.lastName.length > 50)) {
        return { success: false, message: 'Last name must be 2-50 characters.' };
    }
    try {
        const updateData: Partial<{
            name: string;
            firstName: string;
            lastName: string;
            image: string;
        }> = {};
        if (name) updateData.name = name;
        if (data.firstName) updateData.firstName = data.firstName;
        if (data.lastName) updateData.lastName = data.lastName;

        // Fetch the current user to get the old image URL
        const [userRecord] = await db.select().from(user).where(eq(user.id, userId));
        const oldImageUrl = userRecord?.image;

        if (data.image) {
            updateData.image = data.image;
        }
        if (!Object.keys(updateData).length) {
            return { success: false, message: 'No data to update.' };
        }

        // First update the database
        await db.update(user).set(updateData).where(eq(user.id, userId));

        // Only delete the old image file after database update is successful
        if (data.image && oldImageUrl && oldImageUrl !== data.image) {
            try {
                await deleteLogo(oldImageUrl);
            } catch (error) {
                // Log the error but don't fail the entire operation
            }
        }

        return { success: true, message: 'Profile updated successfully.', data: updateData };
    } catch (error) {
        return { success: false, message: 'Failed to update profile.' };
    }
}

export async function changeUserPassword(userId: string, currentPassword: string, newPassword: string) {
    try {
        const ctx = await auth.$context;

        // Get current session to preserve it
        const currentSession = await auth.api.getSession({ headers: await headers() as Headers });
        if (!currentSession?.session?.id) {
            return { success: false, message: 'No active session found.' };
        }

        // Check if user exists
        const [userRecord] = await db.select().from(user).where(eq(user.id, userId));
        if (!userRecord) {
            return { success: false, message: 'User not found.' };
        }

        // Get account record with password
        const [accountRecord] = await db.select().from(account).where(and(
            eq(account.userId, userId),
            inArray(account.providerId, ['credential', 'email'])
        ));
        if (!accountRecord?.password) {
            return { success: false, message: 'No password set for this account.' };
        }

        // Verify current password
        const isValid = await ctx.password.verify({
            password: currentPassword,
            hash: accountRecord.password
        });
        if (!isValid) {
            return { success: false, message: 'Current password is incorrect.' };
        }

        // Prevent new password from being the same as current password
        const isSamePassword = await ctx.password.verify({
            password: newPassword,
            hash: accountRecord.password
        });
        if (isSamePassword) {
            return { success: false, message: 'New password must be different from the current password.' };
        }

        // Hash new password
        const hashedPassword = await ctx.password.hash(newPassword);

        // ✅ Update password using Better Auth's internal adapter, same as resetPassword
        await ctx.internalAdapter.updatePassword(userId, hashedPassword);

        // Delete all sessions for this user except the current one
        await db.delete(session)
            .where(and(
                eq(session.userId, userId),
                ne(session.id, currentSession.session.id)
            ));

        return { success: true, message: 'Password changed successfully. You remain logged in on this device.' };
    } catch (error) {
        return { success: false, message: 'An error occurred while changing the password.' };
    }
}