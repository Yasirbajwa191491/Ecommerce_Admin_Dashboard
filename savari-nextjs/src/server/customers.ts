"use server";

import { and, asc, count, desc, eq, ilike, isNull, not, or, SQL, sql } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { customers } from "~/db/schema/customer-schema";
import { invoices } from "~/db/schema/invoice-schema";
import { jobs } from "~/db/schema/jobs-schema";
import { logSecurityEvent, withFailSafeArray, withFailSafeObject } from "~/lib/utils/security-helpers";
import {
    createCustomerSchema,
    customerSearchSchema,
    updateCustomerSchema,
    type CreateCustomerData,
    type CustomerSearchParams,
    type UpdateCustomerData
} from "~/lib/validations/customer";
import { getUserSessionOrThrow } from "~/server/services/require-user";

type CustomerRecord = typeof customers.$inferSelect;

function requireOperatorId(operatorId?: string) {
    if (!operatorId) throw new Error("operatorId is required");
}



export async function getPaginatedCustomers(
    params: Partial<CustomerSearchParams> = {}
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("CUSTOMER_ACCESS", {
            operatorId,
            action: "paginated_list",
            params,
        });

        try {
            const validatedParams = customerSearchSchema.partial().parse(params);
            const { page = 1, limit = 10, search, status, sortBy, sortOrder } = validatedParams;
            const offset = (page - 1) * limit;

            const conditions: SQL[] = [
                eq(customers.operatorId, operatorId),
                isNull(customers.deletedAt),
            ];

            if (search) {

                conditions.push(
                    or(
                        ilike(customers.firstName, `%${search}%`),
                        ilike(customers.lastName, `%${search}%`),
                        ilike(customers.email, `%${search}%`),
                        ilike(customers.phone, `%${search}%`)
                    )
                );
            }

            if (typeof status === "boolean") {
                conditions.push(eq(customers.status, status));
            }

            const whereCondition = and(...conditions);
            const sortFieldMap = {
                firstName: customers.firstName,
                lastName: customers.lastName,
                email: customers.email,
                phone: customers.phone,
                createdAt: customers.createdAt,
                updatedAt: customers.updatedAt,
                // Add more if needed
            } as const;

            const sortField = sortBy && sortFieldMap[sortBy as keyof typeof sortFieldMap]
                ? sortFieldMap[sortBy as keyof typeof sortFieldMap]
                : customers.createdAt;

            const sortFn = sortOrder === "asc" ? asc : desc;
            const data = await db.query.customers.findMany({
                where: whereCondition,
                with: {
                    business: true,
                },
                orderBy: sortFn(sortField),
                limit,
                offset,
            });

            // Enrich each customer record with related counts (quotes, invoices, bookings)
            const enrichedData = await Promise.all(
                data.map(async (customer): Promise<CustomerRecord & { quotes: number; bookings: number; invoices: number }> => {
                    const quotesRes = await db
                        .select({ value: count() })
                        .from(jobs)
                        .where(and(eq(jobs.customerId, customer.id), eq(jobs.type, "Quote")));

                    const bookingsRes = await db
                        .select({ value: count() })
                        .from(jobs)
                        .where(and(eq(jobs.customerId, customer.id), eq(jobs.type, "Booking")));

                    const invoicesRes = await db
                        .select({ value: count() })
                        .from(invoices)
                        .where(and(eq(invoices.customerId, customer.id), isNull(invoices.deletedAt)));

                    const quotes = Number(quotesRes[0]?.value ?? 0);
                    const bookings = Number(bookingsRes[0]?.value ?? 0);
                    const invoiceCount = Number(invoicesRes[0]?.value ?? 0);

                    return {
                        ...customer,
                        quotes,
                        bookings,
                        invoices: invoiceCount,
                    };
                })
            );

            // Handle sorting by computed fields (quotes, bookings, invoices) in-memory
            const computedFields = ["quotes", "bookings", "invoices"] as const;
            let finalData: typeof enrichedData = enrichedData;
            if (sortBy && (computedFields as readonly string[]).includes(sortBy)) {
                finalData = [...enrichedData].sort((a, b) => {
                    // Type assertion is safe because of the includes check above
                    const field = sortBy as keyof typeof a;
                    const valueA = a[field] as number;
                    const valueB = b[field] as number;
                    return sortOrder === "asc" ? valueA - valueB : valueB - valueA;
                });
            }

            const totalResult = await db
                .select({ count: count() })
                .from(customers)
                .where(whereCondition);

            const total = totalResult[0]?.count || 0;
            const totalPages = Math.ceil(total / limit);

            return {
                data: finalData,
                meta: {
                    page,
                    limit,
                    total,
                    totalPages,
                    hasNextPage: page < totalPages,
                    hasPreviousPage: page > 1,
                },
            };
        } catch (error) {
            throw error;
        }
    });
}



export async function getAllCustomers(): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'list_all' });

        return db.select().from(customers)
            .where(and(
                eq(customers.operatorId, operatorId),
                sql`${customers.deletedAt} IS NULL`
            ))
            .orderBy(customers.firstName);
    });
}

export async function getCustomerById(id: string): Promise<any | null> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'get_by_id', customerId: id });

        const result = await db.select().from(customers)
            .where(and(
                eq(customers.id, id),
                eq(customers.operatorId, operatorId),
                sql`${customers.deletedAt} IS NULL`
            ))
            .limit(1);

        return result[0] ?? null;
    });
}

export async function createCustomer(data: CreateCustomerData): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'create' });

        const user = await getUserSessionOrThrow();
        const validatedData = createCustomerSchema.parse(data);

        try {
            // Check for existing customers with same email or phone (if provided)
            const conditions: SQL[] = [];
            if (validatedData.email) {
                conditions.push(eq(customers.email, validatedData.email));
            }
            if (validatedData.phone && validatedData.phone.length > 0) {
                conditions.push(eq(customers.phone, validatedData.phone));
            }

            if (conditions.length > 0) {
                const existingCustomers = await db
                    .select({ id: customers.id })
                    .from(customers)
                    .where(
                        and(
                            eq(customers.operatorId, operatorId),
                            isNull(customers.deletedAt),
                            or(...conditions)
                        )
                    )
                    .limit(1);

                if (existingCustomers.length > 0) {
                    return {
                        success: false,
                        error: "A customer with this email or phone already exists",
                    };

                }
            }

            const [newCustomer] = await db
                .insert(customers)
                .values({
                    ...validatedData,
                    id: crypto.randomUUID(),
                    operatorId,
                    createdBy: user.id,
                    updatedBy: user.id,
                })
                .returning();

            return {
                success: true,
                customer: newCustomer
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function updateCustomer(
    id: string,
    data: Partial<UpdateCustomerData>
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'update', customerId: id });

        const user = await getUserSessionOrThrow();

        try {
            const validatedData = updateCustomerSchema.partial().parse(data);

            const [existing] = await db.select()
                .from(customers)
                .where(
                    and(
                        eq(customers.id, id),
                        eq(customers.operatorId, operatorId),
                        isNull(customers.deletedAt)
                    )
                );

            if (!existing) {
                throw new Error("Customer not found");
            }

            if (validatedData.email || validatedData.phone) {
                const duplicateConditions: SQL[] = [];
                if (validatedData.email) {
                    duplicateConditions.push(eq(customers.email, validatedData.email));
                }
                if (validatedData.phone && validatedData.phone.length > 0) {
                    duplicateConditions.push(eq(customers.phone, validatedData.phone));
                }

                if (duplicateConditions.length > 0) {
                    const duplicate = await db.select()
                        .from(customers)
                        .where(
                            and(
                                eq(customers.operatorId, operatorId),
                                not(eq(customers.id, id)),
                                isNull(customers.deletedAt),
                                or(...duplicateConditions)
                            )
                        )
                        .limit(1);

                    if (duplicate.length > 0) {
                        return {
                            success: false,
                            error: "A customer with this email or phone already exists",
                        };

                    }
                }
            }

            const [updatedCustomer] = await db.update(customers)
                .set({
                    ...validatedData,
                    updatedBy: user.id,
                    updatedAt: new Date(),
                })
                .where(
                    and(
                        eq(customers.id, id),
                        eq(customers.operatorId, operatorId)
                    )
                )
                .returning();

            if (!updatedCustomer) {
                throw new Error("Failed to update customer");
            }

            return {
                success: true,
                customer: {
                    ...updatedCustomer,
                    createdAt: updatedCustomer.createdAt.toISOString(),
                    updatedAt: updatedCustomer.updatedAt.toISOString(),
                    deletedAt: updatedCustomer.deletedAt?.toISOString() || null
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Update failed'
            };
        }
    });
}

export async function deleteCustomer(id: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'delete', customerId: id });

        const user = await getUserSessionOrThrow();

        try {
            await db.update(customers)
                .set({
                    deletedAt: new Date(),
                    updatedBy: user.id,
                    updatedAt: new Date()
                })
                .where(
                    and(
                        eq(customers.id, id),
                        eq(customers.operatorId, operatorId)
                    )
                );

            return {
                success: true
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error"
            };
        }
    });
}

export async function getCustomersByStatus(status: boolean): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'list_by_status', status });

        return db.select().from(customers)
            .where(and(
                eq(customers.operatorId, operatorId),
                eq(customers.status, status),
                isNull(customers.deletedAt)
            ))
            .orderBy(customers.firstName);
    });
}

export async function getCustomersByBusiness(businessId: string): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'list_by_business', businessId });

        // Fetch basic customer data
        const data = await db.select().from(customers)
            .where(and(
                eq(customers.businessId, businessId),
                eq(customers.operatorId, operatorId),
                isNull(customers.deletedAt)
            ))
            .orderBy(customers.firstName);

        // Enrich with counts
        const enriched = await Promise.all(
            data.map(async (customer): Promise<CustomerRecord & { quotes: number; bookings: number; invoices: number }> => {
                const quotesRes = await db
                    .select({ value: count() })
                    .from(jobs)
                    .where(and(eq(jobs.customerId, customer.id), eq(jobs.type, "Quote")));

                const bookingsRes = await db
                    .select({ value: count() })
                    .from(jobs)
                    .where(and(eq(jobs.customerId, customer.id), eq(jobs.type, "Booking")));

                const invoicesRes = await db
                    .select({ value: count() })
                    .from(invoices)
                    .where(and(eq(invoices.customerId, customer.id), isNull(invoices.deletedAt)));

                return {
                    ...customer,
                    quotes: Number(quotesRes[0]?.value ?? 0),
                    bookings: Number(bookingsRes[0]?.value ?? 0),
                    invoices: Number(invoicesRes[0]?.value ?? 0),
                };
            })
        );

        return enriched;
    });
}

export async function searchCustomers(
    searchTerm: string,
    status?: boolean
): Promise<any[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent('CUSTOMER_ACCESS', { operatorId, action: 'search', searchTerm });

        const conditions: SQL[] = [
            eq(customers.operatorId, operatorId),
            isNull(customers.deletedAt),
            or(
                ilike(customers.firstName, `%${searchTerm}%`),
                ilike(customers.lastName, `%${searchTerm}%`),
                ilike(customers.email, `%${searchTerm}%`),
                ilike(customers.phone, `%${searchTerm}%`)
            )
        ];

        if (typeof status === 'boolean') {
            conditions.push(eq(customers.status, status));
        }

        return db.select().from(customers)
            .where(and(...conditions))
            .orderBy(customers.firstName)
            .limit(50);
    });
}

// Export for backward compatibility
export type CustomerQueryParams = CustomerSearchParams;