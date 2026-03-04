"use server";

import { and, eq, isNull, not, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "~/db/drizzle";
import { vehicleType } from "~/db/schema/vehicle-type-schema";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { vehicleTypeSchema } from "~/lib/validations/vehicle-type";
import { getUserSessionOrThrow } from "~/server/services/require-user";

export async function getAllVehicleTypes(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operatorId, action: 'list_all' });
        return db
            .select()
            .from(vehicleType)
            .where(
                and(
                    eq(vehicleType.operatorId, operatorId),
                    isNull(vehicleType.deletedAt)
                )
            )
            .orderBy(vehicleType.position);
    });
}

export async function getVehicleTypeById(id: string): Promise<any | null> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operatorId, action: 'get_by_id', vehicleTypeId: id });

        const [result] = await db
            .select()
            .from(vehicleType)
            .where(
                and(
                    eq(vehicleType.id, id),
                    eq(vehicleType.operatorId, operatorId),
                    isNull(vehicleType.deletedAt)
                )
            );

        return result || null;
    });
}

export async function createVehicleType(data: {
    name: string;
    description?: string;
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operatorId, action: 'create' });

        try {
            const validatedData = vehicleTypeSchema.parse({ ...data, operatorId });

            // Check for uniqueness
            const existing = await db
                .select({ id: vehicleType.id })
                .from(vehicleType)
                .where(
                    and(
                        eq(vehicleType.operatorId, operatorId),
                        eq(vehicleType.name, validatedData.name),
                        isNull(vehicleType.deletedAt)
                    )
                )
                .limit(1);

            if (existing.length > 0) {
                return {
                    success: false,
                    error: "This vehicle type already exists",
                };
            }

            const user = await getUserSessionOrThrow();

            // Reorder all others
            await db
                .update(vehicleType)
                .set({ position: sql`${vehicleType.position} + 1` })
                .where(
                    and(
                        eq(vehicleType.operatorId, operatorId),
                        isNull(vehicleType.deletedAt)
                    )
                );

            const [newVehicleType] = await db.insert(vehicleType).values({
                ...validatedData,
                id: crypto.randomUUID(),
                position: 0,
                createdBy: user.id,
                updatedBy: user.id,
            }).returning();

            return {
                success: true,
                vehicleType: newVehicleType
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

export async function updateVehicleType(
    id: string,
    data: {
        name?: string;
        description?: string;
        position?: number;
    }
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operatorId, action: 'update', vehicleTypeId: id });

        try {
            if (data.name) {
                const validatedName = vehicleTypeSchema.shape.name.parse(data.name);

                const existing = await db
                    .select({ id: vehicleType.id })
                    .from(vehicleType)
                    .where(
                        and(
                            eq(vehicleType.operatorId, operatorId),
                            eq(vehicleType.name, validatedName),
                            not(eq(vehicleType.id, id)),
                            isNull(vehicleType.deletedAt)
                        )
                    )
                    .limit(1);

                if (existing.length > 0) {
                    return {
                        success: false,
                        error: "This vehicle type name already exists",
                    };
                }
            }

            const user = await getUserSessionOrThrow();

            const [updatedVehicleType] = await db
                .update(vehicleType)
                .set({
                    ...data,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(vehicleType.id, id),
                        eq(vehicleType.operatorId, operatorId),
                        isNull(vehicleType.deletedAt)
                    )
                )
                .returning();

            return {
                success: true,
                vehicleType: updatedVehicleType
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

export async function deleteVehicleType(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operatorId, action: 'delete', vehicleTypeId: id });

        try {
            const user = await getUserSessionOrThrow();

            await db
                .update(vehicleType)
                .set({
                    deletedAt: new Date(),
                    updatedAt: new Date(),
                    updatedBy: user.id,
                })
                .where(
                    and(
                        eq(vehicleType.id, id),
                        eq(vehicleType.operatorId, operatorId),
                        isNull(vehicleType.deletedAt)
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

export async function reorderVehicleTypes(orderedIds: string[]): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operatorId, action: 'reorder' });

        try {
            const user = await getUserSessionOrThrow();

            await Promise.all(
                orderedIds.map((id, index) =>
                    db
                        .update(vehicleType)
                        .set({
                            position: index,
                            updatedBy: user.id,
                            updatedAt: new Date(),
                        })
                        .where(
                            and(
                                eq(vehicleType.id, id),
                                eq(vehicleType.operatorId, operatorId),
                                isNull(vehicleType.deletedAt)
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



export async function getPublicAllVehicleTypes(operator_id: string): Promise<any[]> {
    if (operator_id) {
        logSecurityEvent('VEHICLE_TYPE_ACCESS', { operator_id, action: 'list_all' });
    }
    return db
        .select()
        .from(vehicleType)
        .where(
            and(
                eq(vehicleType.operatorId, operator_id),
                isNull(vehicleType.deletedAt)
            )
        )
        .orderBy(vehicleType.position);

}