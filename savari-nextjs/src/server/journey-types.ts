"use server";

import { and, eq, isNull, not, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "~/db/drizzle";
import { journey } from "~/db/schema/journey-type-schema";
import {
    logSecurityEvent,
    withFailSafeArray,
    withFailSafeObject,
} from "~/lib/utils/security-helpers";
import { journeyTypeSchema } from "~/lib/validations/journey-type";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// GET ALL
export async function getAllJourneyTypes(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("JOURNEY_TYPE_ACCESS", { operatorId, action: "list_all" });

        return db
            .select()
            .from(journey)
            .where(and(eq(journey.operatorId, operatorId), isNull(journey.deletedAt)))
            .orderBy(journey.position);
    });
}

// CREATE
export async function createJourneyType(data: { name: string; operatorId: string }) {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOURNEY_TYPE_ACCESS", { operatorId, action: "create" });

        try {
            const validatedData = journeyTypeSchema.parse({ ...data, operatorId });

            const existing = await db
                .select({ id: journey.id })
                .from(journey)
                .where(
                    and(
                        eq(journey.operatorId, operatorId),
                        eq(journey.name, validatedData.name),
                        isNull(journey.deletedAt)
                    )
                )
                .limit(1);

            if (existing.length > 0) {
                return { success: false, error: "This journey type already exists" };
            }

            const user = await getUserSessionOrThrow();

            await db
                .update(journey)
                .set({ position: sql`${journey.position} + 1` })
                .where(and(eq(journey.operatorId, operatorId), isNull(journey.deletedAt)));

            const [newJourneyType] = await db
                .insert(journey)
                .values({
                    ...validatedData,
                    id: crypto.randomUUID(),
                    position: 0,
                    createdBy: user.id,
                    updatedBy: user.id,
                })
                .returning();

            return { success: true, journeyType: newJourneyType };
        } catch (error) {
            if (error instanceof ZodError) {
                return { success: false, error: error.errors[0]?.message };
            }

            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}

// UPDATE
export async function updateJourneyType(
    id: string,
    data: {
        name?: string;
        position?: number;
    }
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOURNEY_TYPE_ACCESS", {
            operatorId,
            action: "update",
            journeyTypeId: id,
        });

        try {
            if (data.name) {
                const validatedName = journeyTypeSchema.shape.name.parse(data.name);

                const existing = await db
                    .select({ id: journey.id })
                    .from(journey)
                    .where(
                        and(
                            eq(journey.operatorId, operatorId),
                            eq(journey.name, validatedName),
                            not(eq(journey.id, id)),
                            isNull(journey.deletedAt)
                        )
                    )
                    .limit(1);

                if (existing.length > 0) {
                    return {
                        success: false,
                        error: "This journey type name already exists",
                    };
                }

                data.name = validatedName;
            }

            const user = await getUserSessionOrThrow();

            const [updatedJourneyType] = await db
                .update(journey)
                .set({
                    ...data,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(journey.id, id),
                        eq(journey.operatorId, operatorId),
                        isNull(journey.deletedAt)
                    )
                )
                .returning();

            return {
                success: true,
                journeyType: updatedJourneyType,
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
export async function deleteJourneyType(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOURNEY_TYPE_ACCESS", { operatorId, action: "delete", journeyTypeId: id });

        try {
            const user = await getUserSessionOrThrow();

            await db
                .update(journey)
                .set({
                    deletedAt: new Date(),
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(and(eq(journey.id, id), eq(journey.operatorId, operatorId), isNull(journey.deletedAt)));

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
export async function reorderJourneyTypes(orderedIds: string[]): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOURNEY_TYPE_ACCESS", { operatorId, action: "reorder" });

        if (!Array.isArray(orderedIds)) {
            return { success: false, error: "Invalid input: expected an array of journey type IDs." };
        }

        try {
            const user = await getUserSessionOrThrow();

            await Promise.all(
                orderedIds.map((id, idx) =>
                    db
                        .update(journey)
                        .set({
                            position: idx,
                            updatedBy: user.id,
                            updatedAt: new Date(),
                        })
                        .where(and(eq(journey.id, id), eq(journey.operatorId, operatorId), isNull(journey.deletedAt)))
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

export async function getPublicAllJourneyTypes(operator_id: string): Promise<any[]> {
    if (operator_id) {
        logSecurityEvent("JOURNEY_TYPE_ACCESS", { operator_id, action: "list_all" });
    }

    return db
        .select()
        .from(journey)
        .where(and(eq(journey.operatorId, operator_id), isNull(journey.deletedAt)))
        .orderBy(journey.position);

}
