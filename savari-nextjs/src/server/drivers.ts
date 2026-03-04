"use server";

import crypto from "crypto";
import { and, asc, desc, eq, not, sql } from "drizzle-orm";
import { z, ZodError } from "zod";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { drivers } from "~/db/schema/drivers-schema";
import { decryptString, encryptString } from "~/lib/utils/idHasher";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import { updateDriverProfileSchema } from "~/lib/validations/driver-profile";
import { getUserSessionOrThrow } from "~/server/services/require-user";
import { sendEmail } from "./services/email";

// Driver validation schema
const driverSchema = z.object({
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().optional(),
    phoneNumber: z.string()
        .optional()
        .refine(value => !value || /^[0-9+() -]+$/.test(value), {
            message: "Phone number should be valid",
        }),
    email: z.string().email("Invalid email address"),
    addressLine1: z.string().optional(),
    addressLine2: z.string().optional(),
    city: z.string().optional(),
    postcode: z.string()
        .optional()
        .refine(value => !value || /^[A-Za-z0-9\s-]{3,10}$/.test(value), {
            message: "Invalid postcode format",
        }),
    country: z.string().optional(),
    status: z.enum(["Active", "Inactive"]).default("Active"),
    pin: z.string().length(4, "PIN must be 4 digits").regex(/^\d+$/, "PIN must be numeric"),

});

// Pagination and filtering schema
const driverQueryParamsSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    search: z.string().optional(),
    status: z.enum(["Active", "Inactive", "All"]).optional().default("All"),
    sortBy: z.enum(["firstName", "lastName", "email", "phoneNumber", "country", "createdAt"]).optional().default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export type DriverQueryParams = z.infer<typeof driverQueryParamsSchema>;

function encodePin(pin: string): string {
    return encryptString(pin);
}
function decodePin(encrypted: string): string {
    try {
        if (!encrypted) {
            throw new Error('PIN is missing or undefined.');
        }
        if (!encrypted.includes(':')) {
            throw new Error('Legacy hash format; cannot decrypt.');
        }
        return decryptString(encrypted);
    } catch (err) {
        throw new Error('Failed to decode PIN: ' + (err as Error).message);
    }
}


// Helper function to get operator slug
async function getOperatorSlug(operatorId: string): Promise<string> {
    try {
        const [operatorData] = await db
            .select({ slug: operator.slug })
            .from(operator)
            .where(eq(operator.id, operatorId))
            .limit(1);

        return operatorData?.slug || operatorId;
    } catch (error) {
        return operatorId;
    }
}

export async function getAllDrivers(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'list_all' });

        return db.select().from(drivers)
            .where(and(
                eq(drivers.operatorId, operatorId),
                sql`${drivers.deletedAt} IS NULL`
            ))
            .orderBy(drivers.createdAt);
    });
}

export async function getDriverById(id: string): Promise<any | null> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'get_by_id', driverId: id });

        const [driver] = await db.select().from(drivers)
            .where(and(
                eq(drivers.id, id),
                eq(drivers.operatorId, operatorId),
                sql`${drivers.deletedAt} IS NULL`
            ));

        return driver || null;
    });
}

export async function getDriversWithFilters(params: DriverQueryParams): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'filtered_list', params });

        // Parse and validate the query parameters
        const validatedParams = driverQueryParamsSchema.parse(params);
        const { page, limit, search, status, sortBy, sortOrder } = validatedParams;

        // Calculate offset for pagination
        const offset = (page - 1) * limit;

        // Build the where conditions
        const whereConditions = [
            eq(drivers.operatorId, operatorId),
            sql`${drivers.deletedAt} IS NULL`
        ];

        // Add status filter if not "All"
        if (status && status !== "All") {
            whereConditions.push(eq(drivers.status, status));
        }

        // Add search filter if provided with optimized search logic
        if (search && search.trim() !== "") {
            const searchPattern = `%${search.trim()}%`;
            whereConditions.push(
                sql`(
                    ${drivers.firstName} ILIKE ${searchPattern} OR
                    ${drivers.lastName} ILIKE ${searchPattern} OR
                    ${drivers.email} ILIKE ${searchPattern} OR
                    ${drivers.phoneNumber} ILIKE ${searchPattern} OR
                    ${drivers.addressLine1} ILIKE ${searchPattern} OR
                    ${drivers.city} ILIKE ${searchPattern} OR
                    ${drivers.postcode} ILIKE ${searchPattern} OR
                    ${drivers.country} ILIKE ${searchPattern} OR
                    CONCAT(${drivers.firstName}, ' ', COALESCE(${drivers.lastName}, '')) ILIKE ${searchPattern}
                )`
            );
        }

        // Get total count for pagination
        const result = await db.select({
            count: sql<number>`count(*)::int`
        })
            .from(drivers)
            .where(and(...whereConditions));

        const count = result[0]?.count || 0;

        // Determine sort direction
        const sortDirection = sortOrder === "asc" ? asc : desc;

        // Apply sorting based on the sortBy field
        let orderByField;
        switch (sortBy) {
            case "firstName":
                orderByField = drivers.firstName;
                break;
            case "lastName":
                orderByField = drivers.lastName;
                break;
            case "email":
                orderByField = drivers.email;
                break;
            case "phoneNumber":
                orderByField = drivers.phoneNumber;
                break;
            case "country":
                orderByField = drivers.country;
                break;
            default:
                orderByField = drivers.createdAt;
        }

        // Get paginated data
        const data = await db.select()
            .from(drivers)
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
    });
}

export async function createDriver(data: {
    firstName: string;
    lastName?: string;
    phoneNumber: string;
    email: string;
    addressLine1: string;
    addressLine2?: string;
    city?: string;
    postcode?: string;
    country: string;
    status?: "Active" | "Inactive";
    pin: string;
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("DRIVER_ACCESS", { operatorId, action: "create" });

        try {
            const validatedData = driverSchema.parse(data);
            const user = await getUserSessionOrThrow();

            const existingDriver = await db
                .select({ id: drivers.id })
                .from(drivers)
                .where(
                    and(
                        eq(drivers.operatorId, operatorId),
                        eq(drivers.email, data.email),
                        sql`${drivers.deletedAt} IS NULL`
                    )
                )
                .limit(1);

            if (existingDriver.length > 0) {
                return {
                    success: false,
                    error: "A driver with this email already exists",
                };
            }

            const encodedPin = encodePin(data.pin)
            const result = await db
                .insert(drivers)
                .values({
                    id: crypto.randomUUID(),
                    operatorId,
                    firstName: validatedData.firstName,
                    lastName: validatedData.lastName || "",
                    phoneNumber: validatedData.phoneNumber,
                    email: validatedData.email,
                    addressLine1: validatedData.addressLine1,
                    addressLine2: validatedData.addressLine2 || "",
                    city: validatedData.city || "",
                    postcode: validatedData.postcode || "",
                    country: validatedData.country,
                    status: validatedData.status || "Active",
                    pin: encodedPin,
                    createdBy: user.id,
                    updatedBy: user.id,
                })
                .returning();

            const newDriver = result[0];
            if (!newDriver) {
                return {
                    success: false,
                    error: "Failed to create driver",
                };
            }

            return {
                success: true,
                driver: newDriver,
            };
        } catch (error) {
            if (error instanceof ZodError) {
                return {
                    success: false,
                    error: "Invalid driver data: " + error.errors.map((e) => e.message).join(", "),
                };
            }
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred",
            };
        }
    });
}

export async function sendDriverPinEmail(
    driver: { firstName: string; email: string; status: string },
    pin: string
) {
    return withFailSafeObject(async (operatorId) => {
        if (driver.status !== "Active") {
            return { success: false, message: "Cannot send email to inactive drivers." };
        }

        try {
            const operatorSlug = await getOperatorSlug(operatorId);
            const decodedPin = decodePin(pin);
            const emailResult = await sendEmail({
                to: driver.email,
                subject: "Your Savari Driver PIN Code",
                html: `
                    <h2>Hi ${driver.firstName},</h2>
                    <p>Your Driver App login PIN is: <span style="color:#F83350; font-weight:bold">${decodedPin}</span></p>
                    <p>Use your email address, Operator ID: <span style="color:#F83350;">${operatorSlug}</span>, and this PIN to log in to the Driver App.</p>
                    <br />
                    <p>Best,</p>
                    <p>The Savari Team</p>
                `,
            });

            if (!emailResult.success) {
                return {
                    success: false,
                    error: "Failed to send driver PIN email"
                };
            }
            else {
                return {
                    success: true,
                    message: "Driver PIN email sent successfully"
                };
            }
        } catch (err) {
            return {
                success: false,
                error: err instanceof Error ? err.message : "Failed to send driver PIN email"
            };
        }
    });
}

export async function updateDriver(id: string, data: {
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
    email?: string;
    addressLine1?: string;
    addressLine2?: string | null;
    city?: string | null;
    postcode?: string | null;
    country?: string;
    status?: "Active" | "Inactive";
}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'update', driverId: id });

        try {
            const user = await getUserSessionOrThrow();

            // Check if driver exists and belongs to operator
            const [existingDriver] = await db.select()
                .from(drivers)
                .where(and(
                    eq(drivers.id, id),
                    eq(drivers.operatorId, operatorId),
                    sql`${drivers.deletedAt} IS NULL`
                ));

            if (!existingDriver) {
                return {
                    success: false,
                    error: "Driver not found"
                };
            }

            // Check email uniqueness if email is being updated
            if (data.email && data.email !== existingDriver.email) {
                const emailExists = await db.select({ id: drivers.id })
                    .from(drivers)
                    .where(and(
                        eq(drivers.operatorId, operatorId),
                        eq(drivers.email, data.email),
                        not(eq(drivers.id, id)),
                        sql`${drivers.deletedAt} IS NULL`
                    ))
                    .limit(1);

                if (emailExists.length > 0) {
                    return {
                        success: false,
                        error: "A driver with this email already exists"
                    };
                }
            }

            // Filter out undefined values and excluded fields
            const excludedFields = ['pin']; // Add any other field we want to skip/excludee
            const updateData = Object.entries(data)
                .filter(([key, value]) => value !== undefined && !excludedFields.includes(key))
                .reduce((acc, [key, value]) => {
                    acc[key] = value;
                    return acc;
                }, {} as Record<string, any>);

            // Add system fields
            updateData.updatedBy = user.id;
            updateData.updatedAt = new Date();

            const [updatedDriver] = await db.update(drivers)
                .set(updateData)
                .where(and(
                    eq(drivers.id, id),
                    eq(drivers.operatorId, operatorId)
                ))
                .returning();

            return {
                success: true,
                driver: updatedDriver
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function updateDriverPin(id: string, newPin: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'update_pin', driverId: id });

        try {
            const user = await getUserSessionOrThrow();

            const [existingDriver] = await db.select()
                .from(drivers)
                .where(and(
                    eq(drivers.id, id),
                    eq(drivers.operatorId, operatorId),
                    sql`${drivers.deletedAt} IS NULL`
                ));

            if (!existingDriver) {
                return {
                    success: false,
                    error: "Driver not found"
                };
            }

            const result = await db.update(drivers)
                .set({
                    pin: encodePin(newPin),
                    updatedBy: user.id,
                    updatedAt: new Date()
                })
                .where(and(
                    eq(drivers.id, id),
                    eq(drivers.operatorId, operatorId)
                ))
                .returning();

            const updatedDriver = result[0];
            if (!updatedDriver) {
                return {
                    success: false,
                    error: "Failed to update driver PIN"
                };
            }

            // ✅ Send email with updated PIN if driver is active
            if (updatedDriver.status === "Active") {
                // Get operator slug for email
                const operatorSlug = await getOperatorSlug(operatorId);

                const emailResult = await sendEmail({
                    to: existingDriver.email,
                    subject: "Your Updated Savari Driver PIN Code",
                    html: `
                        <h2>Hi ${existingDriver.firstName},</h2>
                        <p>Your driver PIN code has been updated. Your new PIN is: <span style="color:#F83350; font-weight:bold">${newPin}</span></p>
                        <p>Please keep this PIN secure and do not share it with others.</p>
                        <br />
                        <p><strong>Operator ID:</strong> <span style="color:#F83350;">${operatorSlug}</span></p>
                        <br />
                        <p>Best,</p>
                        <p>The Savari Team</p>
                    `,
                });

                if (!emailResult.success) {
                }
            }

            return {
                success: true,
                driver: updatedDriver
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function deleteDriver(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'delete', driverId: id });

        try {
            const user = await getUserSessionOrThrow();

            // Check if driver exists
            const [existingDriver] = await db.select()
                .from(drivers)
                .where(and(
                    eq(drivers.id, id),
                    eq(drivers.operatorId, operatorId),
                    sql`${drivers.deletedAt} IS NULL`
                ));

            if (!existingDriver) {
                return {
                    success: false,
                    error: "Driver not found"
                };
            }

            // Soft delete the driver
            await db.update(drivers)
                .set({
                    deletedAt: new Date(),
                    updatedBy: user.id,
                    updatedAt: new Date()
                })
                .where(and(
                    eq(drivers.id, id),
                    eq(drivers.operatorId, operatorId)
                ));

            return {
                success: true,
                message: "Driver deleted successfully"
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error occurred"
            };
        }
    });
}

export async function getClientDriversData(params: Partial<DriverQueryParams> = {}): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('DRIVER_ACCESS', { operatorId, action: 'client_data', params });

        try {
            const validatedParams = driverQueryParamsSchema.parse(params);
            return await getDriversWithFilters(validatedParams);
        } catch (error) {
            return {
                data: [],
                meta: {
                    total: 0,
                    page: 1,
                    limit: 50,
                    totalPages: 0,
                    hasNextPage: false,
                    hasPrevPage: false
                }
            };
        }
    });
}

// ====== Self-service (driver-authenticated) helpers =====
export async function selfUpdateDriverProfile(driverId: string, data: {
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
    email?: string;
    addressLine1?: string;
    addressLine2?: string | null;
    city?: string | null;
    postcode?: string | null;
    country?: string;
}): Promise<{ success: boolean; driver?: any; message?: string }> {
    try {
        // Validate incoming data
        const validated = updateDriverProfileSchema.parse(data);

        // Fetch existing (non-deleted) driver record to enforce ownership & soft-delete check
        const [existingDriver] = await db
            .select({
                id: drivers.id,
                operatorId: drivers.operatorId,
                email: drivers.email,
            })
            .from(drivers)
            .where(and(eq(drivers.id, driverId), sql`${drivers.deletedAt} IS NULL`))
            .limit(1);

        if (!existingDriver) {
            return { success: false, message: "Driver not found" };
        }

        // Ensure email uniqueness within the same operator if email is being updated
        if (validated.email && validated.email !== existingDriver.email) {
            const emailDuplicate = await db
                .select({ id: drivers.id })
                .from(drivers)
                .where(
                    and(
                        eq(drivers.operatorId, existingDriver.operatorId),
                        eq(drivers.email, validated.email),
                        not(eq(drivers.id, driverId)),
                        sql`${drivers.deletedAt} IS NULL`
                    )
                )
                .limit(1);

            if (emailDuplicate.length > 0) {
                return { success: false, message: "A driver with this email already exists" };
            }
        }

        // Log self-service update for audit trail
        logSecurityEvent('DRIVER_ACCESS', { operatorId: existingDriver.operatorId, driverId, action: 'self_update_profile' });

        // Prepare update payload (exclude undefined values)
        const updatePayload: Record<string, unknown> = Object.entries(validated)
            .filter(([, value]) => value !== undefined)
            .reduce((acc, [key, value]) => {
                acc[key] = value;
                return acc;
            }, {} as Record<string, unknown>);

        if (Object.keys(updatePayload).length === 0) {
            return { success: false, message: "Nothing to update" };
        }

        updatePayload.updatedAt = new Date();
        // Record who performed the self-service update (driver themselves)
        // Do not overwrite updatedBy; keep the last operator user reference for consistency

        // Protect against race-conditions by ensuring the record is still not soft-deleted at update time
        const [updated] = await db
            .update(drivers)
            .set(updatePayload)
            .where(and(eq(drivers.id, driverId), sql`${drivers.deletedAt} IS NULL`))
            .returning({
                id: drivers.id,
                firstName: drivers.firstName,
                lastName: drivers.lastName,
                email: drivers.email,
                phoneNumber: drivers.phoneNumber,
                addressLine1: drivers.addressLine1,
                addressLine2: drivers.addressLine2,
                city: drivers.city,
                postcode: drivers.postcode,
                country: drivers.country,
                status: drivers.status,
                createdAt: drivers.createdAt,
                updatedAt: drivers.updatedAt,
            });

        if (!updated) {
            return { success: false, message: "Failed to update profile (record may have been deleted)" };
        }

        return { success: true, driver: updated };
    } catch (error) {
        const message = error instanceof ZodError ? error.errors.map(e => e.message).join(", ") : "Failed to update profile";
        return { success: false, message };
    }
}

export async function selfChangeDriverPin(driverId: string, oldPin: string, newPin: string): Promise<{ success: boolean; message: string }> {
    try {
        // Validate new PIN format (exactly 4 numeric digits)
        if (!/^\d{4}$/.test(newPin)) {
            return { success: false, message: "PIN must be exactly 4 numeric digits" };
        }

        // Fetch driver ensuring it is not soft-deleted
        const [drv] = await db
            .select({ pin: drivers.pin, deletedAt: drivers.deletedAt, operatorId: drivers.operatorId })
            .from(drivers)
            .where(eq(drivers.id, driverId));

        if (!drv || drv.deletedAt) {
            return { success: false, message: "Driver not found" };
        }
        if (!drv.pin) {
            return { success: false, message: "PIN is not set for this driver" };
        }

        const decodedStoredPin = decodePin(drv.pin);
        if (decodedStoredPin !== oldPin) {
            return { success: false, message: "Old PIN incorrect" };
        }

        // Log self-service PIN change for audit
        logSecurityEvent('DRIVER_ACCESS', { operatorId: drv.operatorId, driverId, action: 'self_change_pin' });

        const newHash = encodePin(newPin);
        // Update PIN while recording who performed the change and ensuring the record is still active (not soft-deleted)
        await db.update(drivers)
            .set({
                pin: newHash,
                updatedAt: new Date(),
                // Do not overwrite updatedBy; retain last operator user reference
            })
            .where(and(
                eq(drivers.id, driverId),
                sql`${drivers.deletedAt} IS NULL`
            ));

        return { success: true, message: "PIN updated" };
    } catch (err) {
        return { success: false, message: "Failed to update pin" };
    }
}