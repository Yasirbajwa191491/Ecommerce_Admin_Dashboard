"use server";

import { and, desc, eq, isNull, not } from "drizzle-orm";
import { ZodError } from "zod";
import { db } from "~/db/drizzle";
import { user } from "~/db/schema/auth-schema";
import { nominalCodes } from "~/db/schema/nominal-code";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { nominalCodeValidation } from "~/lib/validations/nominal-code";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// Get all nominal codes
export async function getAllNominalCodes(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('NOMINAL_CODE_ACCESS', { operatorId, action: 'list_all' });

        return db
            .select({
                id: nominalCodes.id,
                title: nominalCodes.title,
                primary: nominalCodes.primary,
                nominalNumber: nominalCodes.nominalNumber,
                vat: nominalCodes.vat,
                createdAt: nominalCodes.createdAt,
                updatedAt: nominalCodes.updatedAt,
                createdBy: user.name,
            })
            .from(nominalCodes)
            .leftJoin(user, eq(user.id, nominalCodes.createdBy))
            .where(and(
                eq(nominalCodes.operatorId, operatorId),
                isNull(nominalCodes.deletedAt)
            ))
            .orderBy(desc(nominalCodes.createdAt));
    });
}

// Create nominal code
export async function createNominalCode(data: {
    nominalNumber: number;
    title: string;
    vat: string;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('NOMINAL_CODE_ACCESS', { operatorId, action: 'create' });

        try {
            const validatedData = nominalCodeValidation.parse({ ...data, operatorId });

            // Check for duplicates and count existing codes in parallel
            const [existingTitle, existingCode, existingCodesCount] = await Promise.all([
                db
                    .select({ id: nominalCodes.id })
                    .from(nominalCodes)
                    .where(
                        and(
                            eq(nominalCodes.operatorId, operatorId),
                            eq(nominalCodes.title, validatedData.title),
                            isNull(nominalCodes.deletedAt)
                        )
                    )
                    .limit(1),
                db
                    .select({ id: nominalCodes.id })
                    .from(nominalCodes)
                    .where(
                        and(
                            eq(nominalCodes.operatorId, operatorId),
                            eq(nominalCodes.nominalNumber, validatedData.nominalNumber),
                            isNull(nominalCodes.deletedAt)
                        )
                    )
                    .limit(1),
                db
                    .select({ id: nominalCodes.id })
                    .from(nominalCodes)
                    .where(
                        and(
                            eq(nominalCodes.operatorId, operatorId),
                            isNull(nominalCodes.deletedAt)
                        )
                    )
            ]);

            if (existingTitle.length > 0) {
                return {
                    success: false,
                    error: "A nominal code with this title already exists. Please choose a different title.",
                };
            }

            if (existingCode.length > 0) {
                return {
                    success: false,
                    error: "This nominal code number already exists. Please enter a unique code.",
                };
            }

            const currentUser = await getUserSessionOrThrow();

            // Set as primary if this is the first nominal code for the operator
            const isPrimary = existingCodesCount.length === 0 ? "Yes" : "No";

            const [newNominalCode] = await db.insert(nominalCodes).values({
                ...validatedData,
                id: crypto.randomUUID(),
                primary: isPrimary,
                createdBy: currentUser.id,
                updatedBy: currentUser.id,
            }).returning();

            return {
                success: true,
                nominalCode: newNominalCode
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

// Update with validation for title, vat, and nominalCode uniqueness
export async function updateNominalCode(
    id: string,
    data: {
        title?: string;
        vat?: string;
        nominalNumber?: number;
    }
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('NOMINAL_CODE_ACCESS', { operatorId, action: 'update', nominalCodeId: id });

        try {
            const { title, vat, nominalNumber } = data;

            if (title) nominalCodeValidation.shape.title.parse(title);
            if (vat) nominalCodeValidation.shape.vat.parse(vat);
            if (nominalNumber) nominalCodeValidation.shape.nominalNumber.parse(nominalNumber);

            // Check for duplicates in parallel
            const duplicateChecks = [];

            if (title) {
                duplicateChecks.push(
                    db
                        .select({ id: nominalCodes.id })
                        .from(nominalCodes)
                        .where(
                            and(
                                eq(nominalCodes.operatorId, operatorId),
                                eq(nominalCodes.title, title),
                                not(eq(nominalCodes.id, id)),
                                isNull(nominalCodes.deletedAt)
                            )
                        )
                        .limit(1)
                );
            }

            if (nominalNumber) {
                duplicateChecks.push(
                    db
                        .select({ id: nominalCodes.id })
                        .from(nominalCodes)
                        .where(
                            and(
                                eq(nominalCodes.operatorId, operatorId),
                                eq(nominalCodes.nominalNumber, nominalNumber),
                                not(eq(nominalCodes.id, id)),
                                isNull(nominalCodes.deletedAt)
                            )
                        )
                        .limit(1)
                );
            }

            if (duplicateChecks.length > 0) {
                const results = await Promise.all(duplicateChecks);

                let resultIndex = 0;

                if (title && results[resultIndex] && results[resultIndex]!.length > 0) {
                    return {
                        success: false,
                        error: "Another nominal code with this title already exists.",
                    };
                }

                if (title) resultIndex++;

                if (nominalNumber && results[resultIndex] && results[resultIndex]!.length > 0) {
                    return {
                        success: false,
                        error: "Another nominal code with this number already exists.",
                    };
                }
            }

            const currentUser = await getUserSessionOrThrow();

            const [updatedNominalCode] = await db
                .update(nominalCodes)
                .set({
                    ...(title && { title }),
                    ...(vat && { vat }),
                    ...(nominalNumber && { nominalNumber }),
                    updatedBy: currentUser.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(nominalCodes.id, id),
                        eq(nominalCodes.operatorId, operatorId),
                        isNull(nominalCodes.deletedAt)
                    )
                )
                .returning();

            return {
                success: true,
                nominalCode: updatedNominalCode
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

// Set primary nominal code
export async function setPrimaryNominalCode(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('NOMINAL_CODE_ACCESS', { operatorId, action: 'set_primary', nominalCodeId: id });

        try {
            const currentUser = await getUserSessionOrThrow();

            // Check if the nominal code exists and belongs to the operator
            const [nominalCode] = await db
                .select({ id: nominalCodes.id })
                .from(nominalCodes)
                .where(
                    and(
                        eq(nominalCodes.id, id),
                        eq(nominalCodes.operatorId, operatorId),
                        isNull(nominalCodes.deletedAt)
                    )
                )
                .limit(1);

            if (!nominalCode) {
                return {
                    success: false,
                    error: "Nominal code not found",
                };
            }

            // First, unset all primary flags for this operator
            await db
                .update(nominalCodes)
                .set({
                    primary: "No",
                    updatedBy: currentUser.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(nominalCodes.operatorId, operatorId),
                        isNull(nominalCodes.deletedAt)
                    )
                );

            // Then set the selected one as primary
            await db
                .update(nominalCodes)
                .set({
                    primary: "Yes",
                    updatedBy: currentUser.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(nominalCodes.id, id),
                        eq(nominalCodes.operatorId, operatorId),
                        isNull(nominalCodes.deletedAt)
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

// Soft delete nominal code
export async function deleteNominalCode(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('NOMINAL_CODE_ACCESS', { operatorId, action: 'delete', nominalCodeId: id });

        try {
            const currentUser = await getUserSessionOrThrow();

            // Check if the nominal code exists and belongs to the operator
            const [nominalCode] = await db
                .select({ id: nominalCodes.id, primary: nominalCodes.primary })
                .from(nominalCodes)
                .where(
                    and(
                        eq(nominalCodes.id, id),
                        eq(nominalCodes.operatorId, operatorId),
                        isNull(nominalCodes.deletedAt)
                    )
                )
                .limit(1);

            if (!nominalCode) {
                return {
                    success: false,
                    error: "Nominal code not found",
                };
            }

            // Check if this is the primary nominal code
            if (nominalCode.primary === "Yes") {
                return {
                    success: false,
                    error: "Cannot delete the primary nominal code. Please set another code as primary first.",
                };
            }

            // Soft delete the nominal code
            await db
                .update(nominalCodes)
                .set({
                    deletedAt: new Date(),
                    updatedBy: currentUser.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(nominalCodes.id, id),
                        eq(nominalCodes.operatorId, operatorId)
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

// Unmark (unset) primary nominal code
export async function unmarkPrimaryNominalCode(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('NOMINAL_CODE_ACCESS', {
            operatorId,
            action: 'unset_primary',
            nominalCodeId: id,
        });

        try {
            const currentUser = await getUserSessionOrThrow();

            // Ensure the nominal code belongs to the operator and is currently primary
            const [nominalCode] = await db
                .select({ id: nominalCodes.id, primary: nominalCodes.primary })
                .from(nominalCodes)
                .where(
                    and(
                        eq(nominalCodes.id, id),
                        eq(nominalCodes.operatorId, operatorId),
                        isNull(nominalCodes.deletedAt)
                    )
                )
                .limit(1);

            if (!nominalCode) {
                return {
                    success: false,
                    error: "Nominal code not found",
                };
            }

            if (nominalCode.primary !== "Yes") {
                return {
                    success: false,
                    error: "Nominal code is not currently set as primary",
                };
            }

            // Unset primary
            await db
                .update(nominalCodes)
                .set({
                    primary: "No",
                    updatedBy: currentUser.id,
                    updatedAt: new Date(),
                })
                .where(eq(nominalCodes.id, id));

            return { success: true };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}
