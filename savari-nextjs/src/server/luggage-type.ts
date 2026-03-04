"use server";

import { and, eq, isNull, not, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "~/db/drizzle";
import { luggageType } from "~/db/schema/luggage-type-schema";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { luggageTypeSchema } from "~/lib/validations/luggage-type";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// GET ALL
export async function getAllLuggageTypes(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("LUGGAGE_TYPE_ACCESS", { operatorId, action: "list_all" });

        return db
            .select()
            .from(luggageType)
            .where(and(eq(luggageType.operatorId, operatorId), isNull(luggageType.deletedAt)))
            .orderBy(luggageType.position);
    });
}

// CREATE
export async function createLuggageType(data: {
    name: string;
    description?: string;
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("LUGGAGE_TYPE_ACCESS", { operatorId, action: "create" });

        try {
            const validatedData = luggageTypeSchema.parse({ ...data, operatorId });

            const existing = await db
                .select({ id: luggageType.id })
                .from(luggageType)
                .where(
                    and(
                        eq(luggageType.operatorId, operatorId),
                        eq(luggageType.name, validatedData.name),
                        isNull(luggageType.deletedAt)
                    )
                )
                .limit(1);

            if (existing.length > 0) {
                return {
                    success: false,
                    error: "This luggage type already exists",
                };
            }

            const user = await getUserSessionOrThrow();

            await db
                .update(luggageType)
                .set({ position: sql`${luggageType.position} + 1` })
                .where(and(eq(luggageType.operatorId, operatorId), isNull(luggageType.deletedAt)));

            const [newLuggageType] = await db.insert(luggageType).values({
                ...validatedData,
                id: crypto.randomUUID(),
                position: 0,
                createdBy: user.id,
                updatedBy: user.id,
            }).returning();

            return {
                success: true,
                luggageType: newLuggageType
            };
        } catch (error) {
            if (error instanceof ZodError) {
                return {
                    success: false,
                    error: error.errors[0]?.message,
                };
            }

            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}

// UPDATE
export async function updateLuggageType(
    id: string,
    data: {
        name?: string;
        description?: string;
        position?: number;
    }
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("LUGGAGE_TYPE_ACCESS", { operatorId, action: "update", luggageTypeId: id });

        try {
            if (data.name) {
                const validatedName = luggageTypeSchema.shape.name.parse(data.name);

                const existing = await db
                    .select({ id: luggageType.id })
                    .from(luggageType)
                    .where(
                        and(
                            eq(luggageType.operatorId, operatorId),
                            eq(luggageType.name, validatedName),
                            not(eq(luggageType.id, id)),
                            isNull(luggageType.deletedAt)
                        )
                    )
                    .limit(1);

                if (existing.length > 0) {
                    return {
                        success: false,
                        error: "This luggage type name already exists",
                    };
                }
            }

            const user = await getUserSessionOrThrow();

            const [updatedLuggageType] = await db
                .update(luggageType)
                .set({
                    ...data,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(and(eq(luggageType.id, id), eq(luggageType.operatorId, operatorId), isNull(luggageType.deletedAt)))
                .returning();

            return {
                success: true,
                luggageType: updatedLuggageType,
            };
        } catch (error) {
            if (error instanceof ZodError) {
                return {
                    success: false,
                    error: error.errors[0]?.message,
                };
            }

            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}

// DELETE
export async function deleteLuggageType(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("LUGGAGE_TYPE_ACCESS", { operatorId, action: "delete", luggageTypeId: id });

        try {
            const user = await getUserSessionOrThrow();

            await db
                .update(luggageType)
                .set({
                    deletedAt: new Date(),
                    updatedAt: new Date(),
                    updatedBy: user.id,
                })
                .where(and(eq(luggageType.id, id), eq(luggageType.operatorId, operatorId), isNull(luggageType.deletedAt)));

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}

// REORDER
export async function reorderLuggageTypes(orderedIds: string[]): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("LUGGAGE_TYPE_ACCESS", { operatorId, action: "reorder" });

        try {
            const user = await getUserSessionOrThrow();

            await Promise.all(
                orderedIds.map((id, index) =>
                    db
                        .update(luggageType)
                        .set({
                            position: index,
                            updatedBy: user.id,
                            updatedAt: new Date(),
                        })
                        .where(
                            and(
                                eq(luggageType.id, id),
                                eq(luggageType.operatorId, operatorId),
                                isNull(luggageType.deletedAt)
                            )
                        )
                )
            );

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}


export async function getPublicAllLuggageTypes(operator_id: string): Promise<any[]> {
    if (operator_id) {
        logSecurityEvent("LUGGAGE_TYPE_ACCESS", { operator_id, action: "list_all" });
    }
    return db
        .select()
        .from(luggageType)
        .where(and(eq(luggageType.operatorId, operator_id), isNull(luggageType.deletedAt)))
        .orderBy(luggageType.position);

}


