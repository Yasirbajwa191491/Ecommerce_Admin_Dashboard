"use server";

import { and, eq, isNull, not, or, SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "~/db/drizzle";
import { businesses } from "~/db/schema/business-schema";
import {
    logSecurityEvent,
    withFailSafeArray,
    withFailSafeObject,
} from "~/lib/utils/security-helpers";
import { getUserSessionOrThrow } from "~/server/services/require-user";

const businessSchema = z.object({
    name: z.string().min(1, "Business Name is required"),
    phone: z.string().optional().or(z.literal("")),
    email: z.string().email("Invalid email format").optional().or(z.literal("")),
    addressLine1: z.string().optional().or(z.literal("")),
    addressLine2: z.string().optional().or(z.literal("")),
    city: z.string().optional().or(z.literal("")),
    postcode: z.string().optional().or(z.literal("")),
    country: z.string().optional().or(z.literal("")),
    paymentTerms: z.boolean().default(false),
    groupedInvoice: z.boolean().default(false),
    status: z.boolean().default(true),
    quotes: z.number().int().min(0).optional().default(0),
    invoices: z.number().int().min(0).optional().default(0),
    bookings: z.number().int().min(0).optional().default(0),
});

type BusinessInput = z.infer<typeof businessSchema>;

function requireOperatorId(operatorId?: string) {
    if (!operatorId) throw new Error("operatorId is required");
}

export type BusinessQueryParams = {
    page?: number;
    limit?: number;
    search?: string;
    status?: boolean;
    sortBy?: "name" | "createdAt" | "updatedAt";
    sortOrder?: "asc" | "desc";
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

export async function getPaginatedBusinesses(
    params: Partial<BusinessQueryParams> = {},
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", {
            operatorId,
            action: "paginated_list",
            params,
        });

        try {
            const page = Math.max(1, params.page || DEFAULT_PAGE);
            const limit = Math.min(
                Math.max(1, params.limit || DEFAULT_LIMIT),
                MAX_LIMIT,
            );
            const offset = (page - 1) * limit;

            const whereClauses: SQL[] = [
                eq(businesses.operatorId, operatorId),
                isNull(businesses.deletedAt),
            ];

            if (params.status !== undefined) {
                whereClauses.push(eq(businesses.status, params.status));
            }

            if (params.search) {
                const searchTerm = `%${params.search}%`;
                const searchConditions: SQL[] = [];

                searchConditions.push(
                    sql`lower(${businesses.name}) like lower(${searchTerm})`,
                );
                searchConditions.push(
                    sql`lower(${businesses.email}) like lower(${searchTerm})`,
                );
                searchConditions.push(
                    sql`lower(${businesses.phone}) like lower(${searchTerm})`,
                );
                searchConditions.push(
                    sql`lower(${businesses.addressLine1}) like lower(${searchTerm})`,
                );
                searchConditions.push(
                    sql`lower(${businesses.city}) like lower(${searchTerm})`,
                );
                searchConditions.push(
                    sql`lower(${businesses.postcode}) like lower(${searchTerm})`,
                );

                const orCondition = or(...searchConditions);
                if (orCondition) {
                    whereClauses.push(orCondition);
                }
            }

            const sortBy = params.sortBy || "createdAt";
            const sortOrder = params.sortOrder || "desc";
            const orderBy =
                sortOrder === "asc"
                    ? sql`${businesses[sortBy]} asc`
                    : sql`${businesses[sortBy]} desc`;

            // Get the total count of matching records
            const countResult = await db
                .select({ count: sql<number>`count(*)` })
                .from(businesses)
                .where(and(...whereClauses));

            const total = countResult[0]?.count || 0;
            const totalPages = Math.ceil(total / limit);

            // Get the paginated data
            const data = await db
                .select()
                .from(businesses)
                .where(and(...whereClauses))
                .orderBy(orderBy)
                .limit(limit)
                .offset(offset);

            return {
                data,
                meta: {
                    total,
                    page,
                    limit,
                    totalPages,
                    hasNextPage: page < totalPages,
                    hasPrevPage: page > 1,
                },
            };
        } catch (error) {
            throw error;
        }
    });
}

export async function getAllBusinesses(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", { operatorId, action: "list_all" });

        try {
            const result = await db
                .select()
                .from(businesses)
                .where(eq(businesses.operatorId, operatorId));
            return result;
        } catch (error) {
            return [];
        }
    });
}

export async function getBusinessById(id: string): Promise<any | null> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", {
            operatorId,
            action: "get_by_id",
            businessId: id,
        });

        const [result] = await db
            .select()
            .from(businesses)
            .where(and(eq(businesses.id, id), eq(businesses.operatorId, operatorId)));
        return result || null;
    });
}

export async function getPublicBusinessById(
    operator_id: string,
    id: string,
): Promise<any | null> {
    if (operator_id) {
        logSecurityEvent("BUSINESS_ACCESS", {
            operator_id,
            action: "get_by_id",
            businessId: id,
        });
    }

    const [result] = await db
        .select()
        .from(businesses)
        .where(and(eq(businesses.id, id), eq(businesses.operatorId, operator_id)));
    return result || null;
}

export async function createBusiness(data: any): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", { operatorId, action: "create" });

        const user = await getUserSessionOrThrow();
        const validatedData = businessSchema.parse(data);

        try {
            // Check for existing businesses with same email or phone (if provided)
            const conditions: SQL[] = [];
            if (validatedData.email && validatedData.email.length > 0) {
                conditions.push(eq(businesses.email, validatedData.email));
            }
            if (validatedData.phone && validatedData.phone.length > 0) {
                conditions.push(eq(businesses.phone, validatedData.phone));
            }

            if (conditions.length > 0) {
                const existingBusinesses = await db
                    .select({ id: businesses.id })
                    .from(businesses)
                    .where(
                        and(
                            eq(businesses.operatorId, operatorId),
                            isNull(businesses.deletedAt),
                            or(...conditions),
                        ),
                    )
                    .limit(1);

                if (existingBusinesses.length > 0) {
                    throw new Error("A business with this email or phone already exists");
                }
            }
            if (
                await isDuplicateBusinessName({ operatorId, name: validatedData.name })
            ) {
                throw new Error("A business with this name already exists");
            }
            const [newBusiness] = await db
                .insert(businesses)
                .values({
                    ...validatedData,
                    id: crypto.randomUUID(),
                    operatorId,
                    createdBy: user.id,
                    updatedBy: user.id,
                    quotes: validatedData.quotes ?? 0,
                    invoices: validatedData.invoices ?? 0,
                    bookings: validatedData.bookings ?? 0,
                })
                .returning();

            return {
                success: true,
                business: newBusiness,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });
}

export async function updateBusiness(
    id: string,
    data: Partial<BusinessInput>,
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", {
            operatorId,
            action: "update",
            businessId: id,
        });

        const user = await getUserSessionOrThrow();

        try {
            // Debug logging for business update
            console.log("🔍 updateBusiness - Input data:", {
                businessId: id,
                operatorId,
                inputData: data,
                groupedInvoiceValue: data.groupedInvoice,
            });

            const validatedData = businessSchema.partial().parse(data);

            console.log("✅ updateBusiness - Validated data:", {
                businessId: id,
                validatedData,
                groupedInvoiceValidated: validatedData.groupedInvoice,
            });

            const [existing] = await db
                .select()
                .from(businesses)
                .where(
                    and(
                        eq(businesses.id, id),
                        eq(businesses.operatorId, operatorId),
                        isNull(businesses.deletedAt),
                    ),
                );

            if (!existing) {
                throw new Error("Business not found");
            }

            if (validatedData.email || validatedData.phone) {
                const duplicateConditions: SQL[] = [];
                if (validatedData.email && validatedData.email.length > 0) {
                    duplicateConditions.push(eq(businesses.email, validatedData.email));
                }
                if (validatedData.phone && validatedData.phone.length > 0) {
                    duplicateConditions.push(eq(businesses.phone, validatedData.phone));
                }

                if (duplicateConditions.length > 0) {
                    const duplicate = await db
                        .select()
                        .from(businesses)
                        .where(
                            and(
                                eq(businesses.operatorId, operatorId),
                                not(eq(businesses.id, id)),
                                isNull(businesses.deletedAt),
                                or(...duplicateConditions),
                            ),
                        )
                        .limit(1);

                    if (duplicate.length > 0) {
                        throw new Error(
                            "A business with this email or phone already exists",
                        );
                        //throw new Error("A business with this email or phone already exists");
                    }
                }
            }

            if (
                validatedData.name &&
                (await isDuplicateBusinessName({
                    operatorId,
                    name: validatedData.name,
                    excludeId: id,
                }))
            ) {
                throw new Error("A business with this name already exists");
            }
            // Debug what we're about to save
            const updatePayload = {
                ...validatedData,
                updatedBy: user.id,
                updatedAt: new Date(),
            };

            console.log("💾 updateBusiness - About to save:", {
                businessId: id,
                updatePayload,
                groupedInvoiceInPayload: updatePayload.groupedInvoice,
            });

            const [updatedBusiness] = await db
                .update(businesses)
                .set(updatePayload)
                .where(
                    and(eq(businesses.id, id), eq(businesses.operatorId, operatorId)),
                )
                .returning();

            if (!updatedBusiness) {
                throw new Error("Failed to update business");
            }

            console.log("✅ updateBusiness - Successfully saved:", {
                businessId: id,
                savedBusiness: updatedBusiness,
                savedGroupedInvoice: updatedBusiness.groupedInvoice,
            });

            return {
                success: true,
                business: updatedBusiness,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Update failed",
            };
        }
    });
}

export async function getActiveBusinesses(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", { operatorId, action: "list_active" });

        return db
            .select()
            .from(businesses)
            .where(
                and(
                    eq(businesses.operatorId, operatorId),
                    eq(businesses.status, true),
                    isNull(businesses.deletedAt),
                ),
            )
            .orderBy(businesses.name);
    });
}

export async function getBusinessesByStatus(status: boolean): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", {
            operatorId,
            action: "list_by_status",
            status,
        });

        return db
            .select()
            .from(businesses)
            .where(
                and(
                    eq(businesses.operatorId, operatorId),
                    eq(businesses.status, status),
                    isNull(businesses.deletedAt),
                ),
            )
            .orderBy(businesses.name);
    });
}

export async function searchBusinesses(
    searchTerm: string,
    status?: boolean,
): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("BUSINESS_ACCESS", {
            operatorId,
            action: "search",
            searchTerm,
        });

        const whereClauses: SQL[] = [
            eq(businesses.operatorId, operatorId),
            isNull(businesses.deletedAt),
        ];

        if (status !== undefined) {
            whereClauses.push(eq(businesses.status, status));
        }

        if (searchTerm && searchTerm.trim()) {
            const searchConditions: SQL[] = [];
            const term = `%${searchTerm.trim()}%`;

            searchConditions.push(sql`lower(${businesses.name}) like lower(${term})`);
            searchConditions.push(
                sql`lower(${businesses.email}) like lower(${term})`,
            );
            searchConditions.push(
                sql`lower(${businesses.phone}) like lower(${term})`,
            );
            searchConditions.push(
                sql`lower(${businesses.addressLine1}) like lower(${term})`,
            );
            searchConditions.push(sql`lower(${businesses.city}) like lower(${term})`);
            searchConditions.push(
                sql`lower(${businesses.postcode}) like lower(${term})`,
            );

            const orCondition = or(...searchConditions);
            if (orCondition) {
                whereClauses.push(orCondition);
            }
        }

        return db
            .select()
            .from(businesses)
            .where(and(...whereClauses))
            .orderBy(businesses.name)
            .limit(50);
    });
}

async function isDuplicateBusinessName({
    operatorId,
    name,
    excludeId,
}: {
    operatorId: string;
    name: string;
    excludeId?: string;
}) {
    const where: SQL[] = [
        eq(businesses.operatorId, operatorId),
        isNull(businesses.deletedAt),
        sql`lower(${businesses.name}) = lower(${name})`,
    ];

    if (excludeId) {
        where.push(not(eq(businesses.id, excludeId)));
    }

    const result = await db
        .select()
        .from(businesses)
        .where(and(...where))
        .limit(1);
    return result.length > 0;
}
