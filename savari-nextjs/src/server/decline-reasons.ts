"use server";

import { and, eq, not, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "~/db/drizzle";
import { declineReasons } from "~/db/schema/decline-reasons";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { declineReasonSchema } from "~/lib/validations/decline-reasons";
import { getUserSessionOrThrow } from "~/server/services/require-user";

export async function getAllDeclineReasons(type: 'bookings' | 'quotes'): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('DECLINE_REASON_ACCESS', { operatorId, action: 'list_all', type });

        return db.select().from(declineReasons)
            .where(and(
                eq(declineReasons.operatorId, operatorId),
                eq(declineReasons.type, type)
            ))
            .orderBy(declineReasons.position);
    });
}

export async function createDeclineReason(data: {
    name: string;
    type: 'bookings' | 'quotes';
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DECLINE_REASON_ACCESS', { operatorId, action: 'create', type: data.type });

        try {
            // Validate input data
            const validatedData = declineReasonSchema.parse({ ...data, operatorId });

            // Check for uniqueness within the operator's scope
            const existingReason = await db.select({ id: declineReasons.id })
                .from(declineReasons)
                .where(and(
                    eq(declineReasons.operatorId, operatorId),
                    eq(declineReasons.name, validatedData.name),
                    eq(declineReasons.type, validatedData.type)
                ))
                .limit(1);

            if (existingReason.length > 0) {
                return {
                    success: false,
                    error: "This decline reason already exists"
                };
            }

            const user = await getUserSessionOrThrow();

            // Increment position of all existing reasons
            await db.update(declineReasons)
                .set({ position: sql`${declineReasons.position} + 1` })
                .where(and(
                    eq(declineReasons.operatorId, operatorId),
                    eq(declineReasons.type, validatedData.type)
                ));

            const [newReason] = await db.insert(declineReasons).values({
                ...validatedData,
                operatorId,
                id: crypto.randomUUID(),
                position: 0, // Always insert at the top
                createdBy: user.id,
                updatedBy: user.id,
            }).returning();

            return {
                success: true,
                declineReason: newReason
            };
        } catch (error) {
            if (error instanceof ZodError) {
                return {
                    success: false,
                    error: "Invalid decline reason data: " + error.errors.map(e => e.message).join(", ")
                };
            }
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function updateDeclineReason(id: string, data: {
    name?: string;
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DECLINE_REASON_ACCESS', { operatorId, action: 'update', reasonId: id });

        try {
            // If name is being updated, validate it
            if (data.name) {
                const validatedName = declineReasonSchema.shape.name.parse(data.name);

                // Check for uniqueness when updating name
                const existingReason = await db.select({ id: declineReasons.id })
                    .from(declineReasons)
                    .where(and(
                        eq(declineReasons.operatorId, operatorId),
                        eq(declineReasons.name, validatedName),
                        not(eq(declineReasons.id, id)) // Exclude current record
                    ))
                    .limit(1);

                if (existingReason.length > 0) {
                    return {
                        success: false,
                        error: "This decline reason already exists"
                    };
                }
            }

            const user = await getUserSessionOrThrow();

            const [updatedReason] = await db.update(declineReasons).set({
                ...data,
                updatedBy: user.id,
                updatedAt: new Date(),
            }).where(and(
                eq(declineReasons.id, id),
                eq(declineReasons.operatorId, operatorId)
            )).returning();

            return {
                success: true,
                declineReason: updatedReason
            };
        } catch (error) {
            if (error instanceof ZodError) {
                return {
                    success: false,
                    error: "Invalid decline reason data: " + error.errors.map(e => e.message).join(", ")
                };
            }
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function deleteDeclineReason(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DECLINE_REASON_ACCESS', { operatorId, action: 'delete', reasonId: id });

        try {
            await getUserSessionOrThrow();

            await db.delete(declineReasons)
                .where(and(
                    eq(declineReasons.id, id),
                    eq(declineReasons.operatorId, operatorId)
                ));

            return {
                success: true,
                message: "Decline reason deleted successfully"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function reorderDeclineReasons(type: 'bookings' | 'quotes', orderedIds: string[]): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DECLINE_REASON_ACCESS', { operatorId, action: 'reorder', type });

        try {
            const user = await getUserSessionOrThrow();

            await Promise.all(
                orderedIds.map((id, idx) =>
                    db.update(declineReasons)
                        .set({ position: idx, updatedBy: user.id, updatedAt: new Date() })
                        .where(and(
                            eq(declineReasons.id, id),
                            eq(declineReasons.operatorId, operatorId),
                            eq(declineReasons.type, type)
                        ))
                )
            );

            return {
                success: true,
                message: "Decline reasons reordered successfully"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}


export async function getPublicAllDeclineReasons(operator_id: string, type: 'bookings' | 'quotes'): Promise<any[]> {
    if (operator_id) {
        logSecurityEvent('DECLINE_REASON_ACCESS', { operator_id, action: 'list_all', type });
    }

    return db.select().from(declineReasons)
        .where(and(
            eq(declineReasons.operatorId, operator_id),
            eq(declineReasons.type, type)
        ))
        .orderBy(declineReasons.position);
}