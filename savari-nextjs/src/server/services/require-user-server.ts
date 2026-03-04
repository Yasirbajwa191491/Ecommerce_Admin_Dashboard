"use server";

import { headers } from "next/headers";
import {
    getAdminSessionOrThrow,
    getAllOperatorsForAdmin,
    getCurrentOperatorIdForUser,
    getUserSessionOrThrow,
} from "./require-user";

// Server action versions that can use headers() directly
export async function requireUser() {
    const requestHeaders = await headers();
    return getUserSessionOrThrow(requestHeaders);
}

export async function requireAdmin() {
    const requestHeaders = await headers();
    return getAdminSessionOrThrow(requestHeaders);
}

export async function requireCurrentOperatorId() {
    const requestHeaders = await headers();
    return getCurrentOperatorIdForUser(requestHeaders);
}

export async function getOperatorsForAdmin() {
    const requestHeaders = await headers();
    return getAllOperatorsForAdmin(requestHeaders);
} 