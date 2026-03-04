"use server";

import { and, asc, desc, eq, not, sql } from "drizzle-orm";
import { z, ZodError } from "zod";
import { db } from "~/db/drizzle";
import { vehicles } from "~/db/schema/vehicles-schema";
import { logSecurityEvent, withFailSafeObject } from "~/lib/utils/security-helpers";
import { getCurrentOperatorIdForUser, getUserSessionOrThrow } from "~/server/services/require-user";

// Vehicle validation schema
const vehicleSchema = z.object({
    nickname: z.string().min(1, "Vehicle nickname is required"),
    registrationNumber: z.string().min(1, "Registration number is required"),
    class: z.string().min(1, "Vehicle class is required"),
    type: z.string().min(1, "Vehicle type is required"),
    status: z.enum(["Active", "Inactive"]).default("Active"),
    maxSeats: z.number().int().positive().nullable().optional(),
    make: z.string().nullable().optional(),
    model: z.string().nullable().optional(),
    fuelType: z.string().nullable().optional(),
    vin: z.string().nullable().optional(),
});

// Pagination and filtering schema
const vehicleQueryParamsSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    search: z.string().optional(),
    status: z.enum(["Active", "Inactive", "All"]).optional().default("All"),
    sortBy: z.enum(["nickname", "registrationNumber", "class", "type", "createdAt"]).optional().default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export type VehicleQueryParams = z.infer<typeof vehicleQueryParamsSchema>;

function requireOperatorId(operatorId?: string) {
    if (!operatorId) throw new Error("operatorId is required");
}

export async function getAllVehicles(operatorId: string) {
    requireOperatorId(operatorId);
    await getUserSessionOrThrow();

    return db.select().from(vehicles)
        .where(and(
            eq(vehicles.operatorId, operatorId),
            sql`${vehicles.deletedAt} IS NULL` // Only return non-deleted vehicles
        ))
        .orderBy(vehicles.createdAt);
}

export async function getVehicleById(id: string, operatorId: string) {
    requireOperatorId(operatorId);
    await getUserSessionOrThrow();

    const [vehicle] = await db.select().from(vehicles)
        .where(and(
            eq(vehicles.id, id),
            eq(vehicles.operatorId, operatorId),
            sql`${vehicles.deletedAt} IS NULL`
        ));

    return vehicle;
}

export async function getVehiclesWithFilters(operatorId: string, params: VehicleQueryParams) {
    requireOperatorId(operatorId);
    await getUserSessionOrThrow();

    // Parse and validate the query parameters
    const validatedParams = vehicleQueryParamsSchema.parse(params);
    const { page, limit, search, status, sortBy, sortOrder } = validatedParams;

    // Calculate offset for pagination
    const offset = (page - 1) * limit;

    // Build the where conditions
    const whereConditions = [
        eq(vehicles.operatorId, operatorId),
        sql`${vehicles.deletedAt} IS NULL`
    ];

    // Add status filter if not "All"
    if (status && status !== "All") {
        whereConditions.push(eq(vehicles.status, status));
    }

    // Add search filter if provided
    if (search && search.trim() !== "") {
        const searchPattern = `%${search}%`;
        whereConditions.push(
            sql`(
                COALESCE(${vehicles.nickname}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.registrationNumber}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.make}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.model}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.type}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.class}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.fuelType}, '') ILIKE ${searchPattern} OR
                COALESCE(${vehicles.vin}, '') ILIKE ${searchPattern}
            )`
        );
    }

    // Get total count for pagination
    const result = await db.select({
        count: sql<number>`count(*)::int`
    })
        .from(vehicles)
        .where(and(...whereConditions));

    const count = result[0]?.count || 0;

    // Determine sort direction
    const sortDirection = sortOrder === "asc" ? asc : desc;

    // Apply sorting based on the sortBy field
    let orderByField;
    switch (sortBy) {
        case "nickname":
            orderByField = vehicles.nickname;
            break;
        case "registrationNumber":
            orderByField = vehicles.registrationNumber;
            break;
        case "class":
            orderByField = vehicles.class;
            break;
        case "type":
            orderByField = vehicles.type;
            break;
        default:
            orderByField = vehicles.createdAt;
    }

    // Get paginated data
    const data = await db.select()
        .from(vehicles)
        .where(and(...whereConditions))
        .orderBy(sortDirection(orderByField))
        .limit(limit)
        .offset(offset);

    // Calculate pagination metadata
    const totalPages = Math.ceil(count / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    return {
        data,
        meta: {
            total: count,
            page,
            limit,
            totalPages,
            hasNextPage,
            hasPrevPage
        }
    };
}

export async function createVehicle(data: {
    nickname: string;
    registrationNumber: string;
    class: string;
    type: string;
    status?: "Active" | "Inactive";
    maxSeats?: number;
    make?: string;
    model?: string;
    fuelType?: string;
    vin?: string;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_ACCESS', { operatorId, action: 'create' });

        try {
            // Validate input data
            const validatedData = vehicleSchema.parse(data);
            const user = await getUserSessionOrThrow();

            // Check for uniqueness of registration number within the operator's scope
            const existingVehicle = await db.select({ id: vehicles.id })
                .from(vehicles)
                .where(and(
                    eq(vehicles.operatorId, operatorId),
                    eq(vehicles.registrationNumber, data.registrationNumber),
                    sql`${vehicles.deletedAt} IS NULL`
                ))
                .limit(1);

            if (existingVehicle.length > 0) {
                return {
                    success: false,
                    error: "A vehicle with this registration number already exists"
                };
            }

            const [newVehicle] = await db.insert(vehicles).values({
                ...validatedData,
                id: crypto.randomUUID(),
                operatorId,
                status: data.status || "Active",
                createdBy: user.id,
                updatedBy: user.id,
            }).returning();

            return {
                success: true,
                vehicle: newVehicle
            };
        } catch (error) {
            if (error instanceof ZodError) {
                return {
                    success: false,
                    error: "Invalid vehicle data: " + error.errors.map(e => e.message).join(", ")
                };
            }
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function updateVehicle(id: string, data: {
    nickname?: string;
    registrationNumber?: string;
    class?: string;
    type?: string;
    status?: "Active" | "Inactive";
    maxSeats?: number | null;
    make?: string | null;
    model?: string | null;
    fuelType?: string | null;
    vin?: string | null;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_ACCESS', { operatorId, action: 'update', vehicleId: id });

        try {
            const user = await getUserSessionOrThrow();

            // Check if vehicle exists and belongs to operator
            const [existingVehicle] = await db.select()
                .from(vehicles)
                .where(and(
                    eq(vehicles.id, id),
                    eq(vehicles.operatorId, operatorId),
                    sql`${vehicles.deletedAt} IS NULL`
                ));

            if (!existingVehicle) {
                return {
                    success: false,
                    error: "Vehicle not found"
                };
            }

            // Check registration number uniqueness if it's being updated
            if (data.registrationNumber && data.registrationNumber !== existingVehicle.registrationNumber) {
                const regExists = await db.select({ id: vehicles.id })
                    .from(vehicles)
                    .where(and(
                        eq(vehicles.operatorId, operatorId),
                        eq(vehicles.registrationNumber, data.registrationNumber),
                        not(eq(vehicles.id, id)),
                        sql`${vehicles.deletedAt} IS NULL`
                    ))
                    .limit(1);

                if (regExists.length > 0) {
                    return {
                        success: false,
                        error: "A vehicle with this registration number already exists"
                    };
                }
            }

            const [updatedVehicle] = await db.update(vehicles)
                .set({
                    ...data,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(and(
                    eq(vehicles.id, id),
                    eq(vehicles.operatorId, operatorId)
                ))
                .returning();

            return {
                success: true,
                vehicle: updatedVehicle
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function deleteVehicle(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('VEHICLE_ACCESS', { operatorId, action: 'delete', vehicleId: id });

        try {
            const user = await getUserSessionOrThrow();

            // Check if vehicle exists
            const [existingVehicle] = await db.select()
                .from(vehicles)
                .where(and(
                    eq(vehicles.id, id),
                    eq(vehicles.operatorId, operatorId),
                    sql`${vehicles.deletedAt} IS NULL`
                ));

            if (!existingVehicle) {
                return {
                    success: false,
                    error: "Vehicle not found"
                };
            }

            // Soft delete the vehicle
            await db.update(vehicles)
                .set({
                    deletedAt: new Date(),
                    updatedBy: user.id,
                    updatedAt: new Date()
                })
                .where(and(
                    eq(vehicles.id, id),
                    eq(vehicles.operatorId, operatorId)
                ));

            return {
                success: true,
                message: "Vehicle deleted successfully"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

// Client-friendly data fetching with pagination, search and filters
export async function getClientVehiclesData(params: Partial<VehicleQueryParams> = {}) {
    try {
        const user = await getUserSessionOrThrow();
        const operatorId = await getCurrentOperatorIdForUser();

        if (!operatorId) {
            return {

                data: [],
                meta: {
                    total: 0,
                    page: params.page || 1,
                    limit: params.limit || 50,
                    totalPages: 0,
                    hasNextPage: false,
                    hasPrevPage: false
                },

                error: "No active operator selected"
            };
        }

        // Use the new paginated function
        const result = await getVehiclesWithFilters(operatorId, params as VehicleQueryParams);

        return {
            data: result.data,
            meta: result.meta,
            error: null
        };
    } catch (error) {
        return {
            data: [],
            meta: {
                total: 0,
                page: params.page || 1,
                limit: params.limit || 50,
                totalPages: 0,
                hasNextPage: false,
                hasPrevPage: false
            },
            error: error instanceof Error ? error.message : "Failed to load vehicles"
        };
    }
}
