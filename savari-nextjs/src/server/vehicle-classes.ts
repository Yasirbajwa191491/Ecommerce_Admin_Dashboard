"use server";

import { and, eq, isNull, not, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "~/db/drizzle";
import { vehicleClasses as vehicleClass } from "~/db/schema/vehicle-classes-schema";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { vehicleClassSchema } from "~/lib/validations/vehicle-classes";
import { getUserSessionOrThrow } from "~/server/services/require-user";

export async function getAllVehicleClasses(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operatorId, action: 'list_all' });

        return db
            .select()
            .from(vehicleClass)
            .where(
                and(
                    eq(vehicleClass.operatorId, operatorId),
                    isNull(vehicleClass.deletedAt)
                )
            )
            .orderBy(vehicleClass.position);
    });
}

export async function getVehicleClassById(id: string): Promise<any | null> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operatorId, action: 'get_by_id', vehicleClassId: id });

        const [result] = await db
            .select()
            .from(vehicleClass)
            .where(
                and(
                    eq(vehicleClass.id, id),
                    eq(vehicleClass.operatorId, operatorId),
                    isNull(vehicleClass.deletedAt)
                )
            );

        return result || null;
    });
}

export async function createVehicleClass(data: {
    name: string;
    description?: string;
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operatorId, action: 'create' });

        try {
            const validatedData = vehicleClassSchema.parse({ ...data, operatorId });

            // Check for uniqueness
            const existing = await db
                .select({ id: vehicleClass.id })
                .from(vehicleClass)
                .where(
                    and(
                        eq(vehicleClass.operatorId, operatorId),
                        eq(vehicleClass.name, validatedData.name),
                        isNull(vehicleClass.deletedAt)
                    )
                )
                .limit(1);

            if (existing.length > 0) {
                return {
                    success: false,
                    error: "This vehicle class already exists",
                };
            }

            const user = await getUserSessionOrThrow();

            // Reorder all others
            await db
                .update(vehicleClass)
                .set({ position: sql`${vehicleClass.position} + 1` })
                .where(
                    and(
                        eq(vehicleClass.operatorId, operatorId),
                        isNull(vehicleClass.deletedAt)
                    )
                );

            const [newVehicleClass] = await db.insert(vehicleClass).values({
                ...validatedData,
                id: crypto.randomUUID(),
                position: 0,
                createdBy: user.id,
                updatedBy: user.id,
            }).returning();

            return {
                success: true,
                vehicleClass: newVehicleClass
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

export async function updateVehicleClass(
    id: string,
    data: {
        name?: string;
        description?: string;
        position?: number;
    }
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operatorId, action: 'update', vehicleClassId: id });

        try {
            if (data.name) {
                const validatedName = vehicleClassSchema.shape.name.parse(data.name);

                const existing = await db
                    .select({ id: vehicleClass.id })
                    .from(vehicleClass)
                    .where(
                        and(
                            eq(vehicleClass.operatorId, operatorId),
                            eq(vehicleClass.name, validatedName),
                            not(eq(vehicleClass.id, id)),
                            isNull(vehicleClass.deletedAt)
                        )
                    )
                    .limit(1);

                if (existing.length > 0) {
                    return {
                        success: false,
                        error: "This vehicle class name already exists",
                    };
                }
            }

            const user = await getUserSessionOrThrow();

            const [updatedVehicleClass] = await db
                .update(vehicleClass)
                .set({
                    ...data,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(vehicleClass.id, id),
                        eq(vehicleClass.operatorId, operatorId),
                        isNull(vehicleClass.deletedAt)
                    )
                )
                .returning();

            return {
                success: true,
                vehicleClass: updatedVehicleClass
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

export async function deleteVehicleClass(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operatorId, action: 'delete', vehicleClassId: id });

        try {
            const user = await getUserSessionOrThrow();

            await db
                .update(vehicleClass)
                .set({
                    deletedAt: new Date(),
                    updatedAt: new Date(),
                    updatedBy: user.id,
                })
                .where(
                    and(
                        eq(vehicleClass.id, id),
                        eq(vehicleClass.operatorId, operatorId),
                        isNull(vehicleClass.deletedAt)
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

export async function reorderVehicleClasses(orderedIds: string[]): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operatorId, action: 'reorder' });

        try {
            const user = await getUserSessionOrThrow();

            await Promise.all(
                orderedIds.map((id, index) =>
                    db
                        .update(vehicleClass)
                        .set({
                            position: index,
                            updatedBy: user.id,
                            updatedAt: new Date(),
                        })
                        .where(
                            and(
                                eq(vehicleClass.id, id),
                                eq(vehicleClass.operatorId, operatorId),
                                isNull(vehicleClass.deletedAt)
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




export async function getPublicAllVehicleClasses(operator_Id: string): Promise<any[]> {

    if (operator_Id) {
        logSecurityEvent('VEHICLE_CLASS_ACCESS', { operator_Id, action: 'list_all' });
    }

    return db
        .select()
        .from(vehicleClass)
        .where(
            and(
                eq(vehicleClass.operatorId, operator_Id),
                isNull(vehicleClass.deletedAt)
            )
        )
        .orderBy(vehicleClass.position);
}