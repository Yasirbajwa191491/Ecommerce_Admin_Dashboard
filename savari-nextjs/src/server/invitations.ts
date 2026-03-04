"use server";

import { randomUUID } from 'crypto';
import { addDays } from "date-fns";
import { and, eq, or } from 'drizzle-orm';
import { headers } from "next/headers";
import { db } from "~/db/drizzle";
import { invitation, member, memberRoles, operator, user, type MemberRole } from "~/db/schema/auth-schema";
import { auth } from "~/lib/auth/auth";
import { getUserSessionOrThrow } from "~/server/services/require-user";
import { sendOrganizationInvitation } from "../components/features/email/organization";
export async function inviteMember(email: string, role: string, operatorId: string) {

    const session = await auth.api.getSession({
        headers: await headers()
    });


    if (!session?.user) {
        return { success: false, error: "Unauthorized" };
    }

    try {

        // Get inviter and operator details
        const [inviter] = await db.select().from(user).where(eq(user.id, session.user.id));

        if (!inviter) {
            return { success: false, error: "Unauthorized" };
        }

        const [operatorData] = await db.select()
            .from(operator)
            .where(eq(operator.id, operatorId));


        if (!operatorData) {
            return { success: false, error: "Organization not found" };
        }

        // Check if user is already a member
        const existingMember = await db.select()
            .from(member)
            .innerJoin(user, and(
                eq(member.userId, user.id),
                eq(user.email, email)
            ))
            .where(eq(member.operatorId, operatorId));


        if (existingMember.length > 0) {
            return {
                success: false,
                error: "This user is already a member of the organization"
            };
        }

        // Check for existing invitations (pending or accepted)
        const existingInvitations = await db.select()
            .from(invitation)
            .where(
                and(
                    eq(invitation.email, email),
                    eq(invitation.operatorId, operatorId),
                    or(
                        eq(invitation.status, 'pending'),
                        eq(invitation.status, 'accepted')
                    )
                )
            );


        // Handle existing invitations
        if (existingInvitations.length > 0) {
            const existing = existingInvitations[0];
            if (!existing) return { success: false, error: "Invalid invitation state" };
            if (existing.status === "accepted") {
                return {
                    success: false,
                    error: "User is already a member of this organization"
                };
            }

            // For pending invitations
            if (new Date() > existing?.expiresAt) {
                // Delete expired invitation before creating new one
                await db.delete(invitation)
                    .where(eq(invitation.id, existing.id));
            } else {
                return {
                    success: false,
                    error: "A pending invitation already exists for this user",
                    invitationId: existing.id // Return existing ID for reference
                };
            }
        }

        // Create new invitation
        const invitationId = randomUUID();
        const expiresAt = addDays(new Date(), 7); // 7 days expiration


        await db.insert(invitation).values({
            id: invitationId,
            operatorId,
            email,
            role,
            status: "pending",
            expiresAt,
            inviterId: inviter.id,
            createdAt: new Date(),
            updatedAt: new Date()
        });


        // Send invitation email
        console.log("🔍 Sending invitation email...", {
            email,
            teamName: operatorData.name,
            inviteUrl: `${process.env.BETTER_AUTH_URL}/accept-invitation?token=${invitationId}`
        });

        await sendOrganizationInvitation({
            email,
            invitedByUsername: inviter.name ?? "A team member",
            teamName: operatorData.name,
            inviteLink: `${process.env.BETTER_AUTH_URL}/accept-invitation?token=${invitationId}`
        });


        // Audit log entry

        return {
            success: true,
            invitationId,
            expiresAt: expiresAt.toISOString()
        };
    } catch (error) {

        // Audit log for failure
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to create invitation"
        };
    }
}



export async function acceptInvitation(invitationId: string, userId: string) {
    try {
        const currentUser = await getUserSessionOrThrow();

        // Verify invitation exists and is valid
        const [invite] = await db.select()
            .from(invitation)
            .where(eq(invitation.id, invitationId));

        if (!invite) {
            return { success: false, error: "Invitation not found" };
        }

        if (invite.status !== "pending") {
            return { success: false, error: "Invitation already used or expired" };
        }

        if (new Date() > invite.expiresAt) {
            return { success: false, error: "Invitation has expired" };
        }

        // Check if user already a member
        const existingMember = await db
            .select()
            .from(member)
            .where(
                and(
                    eq(member.userId, userId),
                    eq(member.operatorId, invite.operatorId)
                )
            );

        if (existingMember.length > 0) {
            return { success: false, error: "You are already a member" };
        }

        // Verify the invitation email matches the user's email
        if (currentUser?.email?.toLowerCase() !== invite.email.toLowerCase()) {
            return {
                success: false,
                error: "Invitation email does not match your account email"
            };
        }

        // Validate and map role to ensure it's a valid memberRole
        let roleToUse: MemberRole = "member"; // Default to member
        if (invite.role) {
            const lowerRole = invite.role.toLowerCase();
            // Check if the role is valid in the current enum
            if (memberRoles.includes(lowerRole as MemberRole)) {
                roleToUse = lowerRole as MemberRole;
            }
        }

        // Create membership with the validated role
        await db.insert(member).values({
            id: randomUUID(),
            operatorId: invite.operatorId,
            userId,
            appId: "tms",
            role: roleToUse,
            status: "active"
        });

        // Update invitation status
        await db.update(invitation)
            .set({ status: "accepted" })
            .where(eq(invitation.id, invitationId));

        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to accept invitation"
        };
    }
}

export async function getInvitation(invitationId: string) {
    const [invite] = await db.select({
        invitation: invitation,
        operator: operator,
        inviter: user
    })
        .from(invitation)
        .where(eq(invitation.id, invitationId))
        .leftJoin(operator, eq(invitation.operatorId, operator.id))
        .leftJoin(user, eq(invitation.inviterId, user.id));

    if (!invite) {
        return null;
    }

    return {
        ...invite.invitation,
        operator: invite.operator,
        inviter: invite.inviter
    };
}


// ~/server/invitations.ts
export async function rejectInvitation(invitationId: string) {
    try {
        // Verify invitation exists and is valid
        const [invite] = await db.select()
            .from(invitation)
            .where(eq(invitation.id, invitationId));

        if (!invite) {
            return { success: false, error: "Invitation not found" };
        }

        if (invite.status !== "pending") {
            return { success: false, error: "Invitation already used or expired" };
        }
        const user = await getUserSessionOrThrow();
        if (user?.email?.toLowerCase() !== invite.email.toLowerCase()) {
            return {
                success: false,
                error: "Invitation email does not match your account email"
            };
        }
        // Update invitation status to rejected
        await db.update(invitation)
            .set({ status: "rejected" })
            .where(eq(invitation.id, invitationId));

        return { success: true };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to reject invitation"
        };
    }
}

export async function getInvitationsByOperator(operatorId: string) {
    try {
        const invites = await db.select({
            invitation: invitation,
            inviter: {
                id: user.id,
                name: user.name,
                email: user.email,
            }
        })
            .from(invitation)
            .where(eq(invitation.operatorId, operatorId))
            .leftJoin(user, eq(invitation.inviterId, user.id))
            .orderBy(invitation.createdAt);

        return {
            success: true,
            data: invites.map(item => ({
                ...item.invitation,
                inviter: item.inviter
            }))
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to fetch invitations"
        };
    }
}

export async function manuallyActivateInvitation(
    invitationId: string,
    firstName: string,
    lastName: string,
    password: string,
    role: string,
    status: string
) {
    try {
        const currentUser = await getUserSessionOrThrow();

        // Get the invitation
        const [invite] = await db.select()
            .from(invitation)
            .where(eq(invitation.id, invitationId));

        if (!invite) {
            return { success: false, error: "Invitation not found" };
        }

        if (invite.status !== "pending") {
            return { success: false, error: "Invitation is not pending" };
        }

        // Validate role first before creating user
        let roleToUse: MemberRole = "member"; // Default to member
        if (role) {
            const lowerRole = role.toLowerCase();
            // Check if the role is valid in the current enum
            if (memberRoles.includes(lowerRole as MemberRole)) {
                roleToUse = lowerRole as MemberRole;
            }
        }

        // Create the user without auto sign-in
        const ctx = await auth.$context;
        const hashedPassword = await ctx.password.hash(password);

        // Generate user ID
        const userId = randomUUID();
        const fullName = `${firstName} ${lastName}`.trim();

        try {
            // Create user directly with the database
            await db.insert(user).values({
                id: userId,
                name: fullName,
                firstName,
                lastName: lastName || null,
                email: invite.email,
                emailVerified: true,
                role: "member",
                activeOperatorId: invite.operatorId,
                createdAt: new Date(),
                updatedAt: new Date()
            });

            // Create credential account
            await ctx.internalAdapter.createAccount({
                userId,
                providerId: "credential",
                providerAccountId: invite.email,
                password: hashedPassword,
                accountId: invite.email
            });

            // Create membership with the validated role
            await db.insert(member).values({
                id: randomUUID(),
                operatorId: invite.operatorId,
                userId,
                appId: "tms",
                role: roleToUse,
                status: status.toLowerCase(),
            });

            // Update invitation status
            await db.update(invitation)
                .set({ status: "accepted" })
                .where(eq(invitation.id, invitationId));

            return {
                success: true,
                userId,
                message: "User account created and invitation accepted"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Failed to activate invitation"
            };
        }
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to activate invitation"
        };
    }
}