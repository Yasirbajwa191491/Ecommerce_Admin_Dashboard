"use server";

import { and, eq, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { source } from "~/db/schema/source-schema";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { sourceReorderSchema, sourceSchema, sourceUpdateSchema } from "~/lib/validations/sources";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// Common query filters for sources
const activeSourcesWhere = (operatorId: string, additionalConditions?: Parameters<typeof and>) => {
    const conditions = [
        eq(source.operatorId, operatorId),
        sql`${source.deletedAt} IS NULL`
    ];
    return additionalConditions ? and(...conditions, ...additionalConditions) : and(...conditions);
};

// Check if source exists
async function findSource(id: string, operatorId: string) {
    const [result] = await db.select().from(source)
        .where(activeSourcesWhere(operatorId, [eq(source.id, id)]))
        .limit(1);
    return result;
}

// Check for duplicate names
async function checkDuplicateName(name: string, operatorId: string, excludeId?: string) {
    const conditions = [eq(source.name, name)];
    if (excludeId) {
        conditions.push(sql`${source.id} != ${excludeId}`);
    }

    const duplicates = await db.select().from(source)
        .where(activeSourcesWhere(operatorId, conditions))
        .limit(1);

    return duplicates.length > 0;
}

export async function getAllSources(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('SOURCE_ACCESS', { operatorId, action: 'list_all' });

        return await db.select().from(source)
            .where(activeSourcesWhere(operatorId))
            .orderBy(source.position);
    });
}

export async function getSourceById(id: string): Promise<any | null> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('SOURCE_ACCESS', { operatorId, action: 'get_by_id', sourceId: id });

        if (!id) throw new Error("Source ID is required");

        const result = await findSource(id, operatorId);
        return result || null;
    });
}

export async function createSource(data: {
    name: string;
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('SOURCE_ACCESS', { operatorId, action: 'create' });

        try {
            const user = await getUserSessionOrThrow();

            // Validate input
            const validatedData = sourceSchema.parse({ ...data, operatorId });

            // Check for duplicates
            if (await checkDuplicateName(validatedData.name, operatorId)) {
                return {
                    success: false,
                    error: "A source with this name already exists"
                };
            }

            const sourceId = crypto.randomUUID();

            // First, increment existing positions
            await db.update(source)
                .set({
                    position: sql`${source.position} + 1`,
                    updatedAt: new Date(),
                    updatedBy: user.id
                })
                .where(activeSourcesWhere(operatorId));

            // Then insert new source at position 0
            const [newSource] = await db.insert(source).values({
                id: sourceId,
                operatorId,
                name: validatedData.name,
                position: 0,
                createdBy: user.id,
                updatedBy: user.id,
            }).returning();

            return {
                success: true,
                source: newSource
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function updateSource(id: string, data: {
    name?: string;
    position?: number;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('SOURCE_ACCESS', { operatorId, action: 'update', sourceId: id });

        try {
            const user = await getUserSessionOrThrow();

            if (!id) throw new Error("Source ID is required");

            // Validate input
            const validatedData = sourceUpdateSchema.parse(data);

            // Check if source exists
            const existingSource = await findSource(id, operatorId);
            if (!existingSource) {
                return {
                    success: false,
                    error: "Source not found"
                };
            }

            // Check for duplicate names if updating name
            if (validatedData.name && validatedData.name !== existingSource.name) {
                if (await checkDuplicateName(validatedData.name, operatorId, id)) {
                    return {
                        success: false,
                        error: "A source with this name already exists"
                    };
                }
            }

            const [updatedSource] = await db.update(source).set({
                ...validatedData,
                updatedBy: user.id,
                updatedAt: new Date(),
            }).where(and(
                eq(source.id, id),
                eq(source.operatorId, operatorId)
            )).returning();

            return {
                success: true,
                source: updatedSource
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function deleteSource(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('SOURCE_ACCESS', { operatorId, action: 'delete', sourceId: id });

        try {
            const user = await getUserSessionOrThrow();

            if (!id) throw new Error("Source ID is required");

            // Check if source exists
            const existingSource = await findSource(id, operatorId);
            if (!existingSource) {
                return {
                    success: false,
                    error: "Source not found"
                };
            }

            // Soft delete
            await db.update(source).set({
                deletedAt: new Date(),
                updatedBy: user.id,
                updatedAt: new Date()
            }).where(and(
                eq(source.id, id),
                eq(source.operatorId, operatorId)
            ));

            return {
                success: true,
                message: "Source deleted successfully"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function reorderSources(orderedIds: string[]): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('SOURCE_ACCESS', { operatorId, action: 'reorder' });

        try {
            const user = await getUserSessionOrThrow();

            // Validate input
            const validatedData = sourceReorderSchema.parse({ orderedIds });
            const validatedIds = validatedData.orderedIds;

            if (validatedIds.length === 0) {
                return {
                    success: false,
                    error: "At least one source ID is required"
                };
            }

            // Verify all IDs exist
            const existingSources = await db.select({ id: source.id }).from(source)
                .where(activeSourcesWhere(operatorId));

            const existingIds = new Set(existingSources.map(s => s.id));
            const invalidIds = validatedIds.filter(id => !existingIds.has(id));

            if (invalidIds.length > 0) {
                return {
                    success: false,
                    error: `Invalid source IDs: ${invalidIds.join(', ')}`
                };
            }

            // Update positions in parallel
            const updatePromises = validatedIds.map((id, index) =>
                db.update(source)
                    .set({
                        position: index,
                        updatedBy: user.id,
                        updatedAt: new Date()
                    })
                    .where(and(
                        eq(source.id, id),
                        eq(source.operatorId, operatorId)
                    ))
            );

            await Promise.all(updatePromises);

            return {
                success: true,
                message: "Sources reordered successfully"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
} 