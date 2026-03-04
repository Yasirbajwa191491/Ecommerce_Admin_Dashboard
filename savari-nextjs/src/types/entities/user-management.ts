// src/types/entities/user-management.ts

// Member status constants
export const MEMBER_STATUS = {
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
    PENDING: 'Pending',
} as const;

export type MemberStatus = typeof MEMBER_STATUS[keyof typeof MEMBER_STATUS];

// Member roles from auth-schema
export const MEMBER_ROLES = ["admin", "member", "driver", "owner"] as const;
export type MemberRole = typeof MEMBER_ROLES[number];

// Invitation status constants
export const INVITATION_STATUS = {
    PENDING: 'pending',
    ACCEPTED: 'accepted',
    REJECTED: 'rejected',
    EXPIRED: 'expired',
} as const;

export type InvitationStatus = typeof INVITATION_STATUS[keyof typeof INVITATION_STATUS];

// Base Member interface from database
export interface Member {
    id: string;
    name: string | null;
    email: string;
    role: string;
    createdAt: Date | null;
    operatorIds: string[];
    status?: string;
}

// Invitation interface from database
export interface Invitation {
    id: string;
    operatorId: string;
    email: string;
    role: string | null;
    status: InvitationStatus;
    expiresAt: Date;
    inviterId: string;
    createdAt: Date | null;
    updatedAt: Date | null;
    inviter?: {
        id: string;
        name: string | null;
        email: string;
    } | null;
}

// Combined user member interface for UI
export interface UserMember {
    id?: string | number;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    status?: MemberStatus;
    dateJoined?: string;
    lastActive?: string;
    expiresAt?: Date;
    inviter?: string;
    operatorIds?: string[];
    password?: string;
    confirmPassword?: string;
}

// Form data interfaces for mutations
export interface UpdateNameData {
    userId: string;
    firstName: string;
    lastName: string;
}

export interface UpdatePasswordData {
    userId: string;
    password: string;
}

export interface UpdateRoleData {
    userId: string;
    role: MemberRole;
}

export interface UpdateOperatorsData {
    userId: string;
    operatorIds: string[];
}

// Invitation data interfaces for mutations 
export interface InvitationData {
    email: string;
    role: string;
    operatorId: string;
}

export interface ActivateInvitationData {
    invitationId: string;
    firstName: string;
    lastName: string;
    password: string;
}

export interface SendInvitationData {
    email: string;
    role: string;
}

// Operator interface for user management
export interface Operator {
    id: string;
    name: string;
    slug: string | null;
    logo?: string | null;
    plan?: string | null;
    createdAt?: Date;
}