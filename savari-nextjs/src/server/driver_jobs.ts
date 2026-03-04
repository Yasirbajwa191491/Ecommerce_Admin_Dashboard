import { and, asc, between, count, eq, gte, inArray, lte, not } from "drizzle-orm";
import { aliasedTable } from "drizzle-orm/alias";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { customers } from "~/db/schema/customer-schema";
import { addresses, driverMovements, jobs, journeys, movements, vias } from "~/db/schema/jobs-schema";
import { journey as journeyType } from "~/db/schema/journey-type-schema";
import { luggageType } from "~/db/schema/luggage-type-schema";
import { vehicleClasses } from "~/db/schema/vehicle-classes-schema";
import { vehicleType } from "~/db/schema/vehicle-type-schema";
import { vehicles } from "~/db/schema/vehicles-schema";
import { cache, generateCacheKey } from "~/lib/utils/cache";
import { toOperatorDisplay } from "~/lib/utils/dateTimeTZ-improved";

interface DatePresetFilters {
    today?: boolean;
    currentWeek?: boolean;
    currentMonth?: boolean;
}

export interface DriverJobsFilters {
    fromDate?: Date;
    toDate?: Date;
    preset?: keyof DatePresetFilters; // 'today' | 'currentWeek' | 'currentMonth'
    status?: 'Pending' | 'Dispatched' | 'Accepted' | 'Rejected';
}

async function getOperatorTZ(opId: string): Promise<string> {
    const key = generateCacheKey("operator_tz", opId);
    const cached = cache.get(key) as string | null;
    if (cached) return cached;

    const [op] = await db.select({ tz: operator.timeZone }).from(operator).where(eq(operator.id, opId)).limit(1);
    const tz = op?.tz || "UTC";
    cache.set(key, tz, 60 * 60 * 1000); // cache 1h
    return tz;
}

export async function getDriverJobs(driverId: string, filters: DriverJobsFilters = {}) {
    /* Build base where conditions */
    const whereCond = [
        eq(driverMovements.driverId, driverId),
        not(inArray(movements.status, ['Unassigned', 'Assigned'])),
    ];

    // Date filtering based on collection address departureDate
    if (filters.preset) {
        const now = new Date();

        /*
         * Always calculate preset ranges in UTC so results are consistent with
         * the UTC calculations used for custom `fromDate` / `toDate` filters.
         */

        if (filters.preset === "today") {
            // Today 00:00-23:59 (UTC)
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
            const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
            whereCond.push(between(addresses.departureDate, start, end));
        } else if (filters.preset === "currentWeek") {
            // ISO week (Mon-Sun) in UTC
            const weekday = now.getUTCDay(); // 0-6, Sunday = 0
            const mondayDiff = now.getUTCDate() - weekday + (weekday === 0 ? -6 : 1);
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), mondayDiff));
            const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
            whereCond.push(between(addresses.departureDate, start, end));
        } else if (filters.preset === "currentMonth") {
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
            const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
            whereCond.push(between(addresses.departureDate, start, end));
        }
    } else {
        if (filters.fromDate) {
            const start = new Date(filters.fromDate);
            start.setUTCHours(0, 0, 0, 0);
            whereCond.push(gte(addresses.departureDate, start));

            // if no toDate provided, auto set to end-of-day of fromDate
            if (!filters.toDate) {
                const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
                whereCond.push(lte(addresses.departureDate, end));
            }
        }
        if (filters.toDate) {
            const end = new Date(filters.toDate);
            end.setUTCHours(23, 59, 59, 999);
            whereCond.push(lte(addresses.departureDate, end));
        }
    }

    /* Query */
    // alias additional addresses
    const destAddr = aliasedTable(addresses, "destAddr");
    const retColAddr = aliasedTable(addresses, "retColAddr");
    const retDestAddr = aliasedTable(addresses, "retDestAddr");

    const rows = await db
        .select({
            movement: movements,
            journey: journeys,
            collectionAddress: addresses,
            destinationAddress: destAddr,
            returnCollectionAddress: retColAddr,
            returnDestinationAddress: retDestAddr,
            vehicle: vehicles,
            vehicleClass: vehicleClasses,
            vehicleType: vehicleType,
            job: jobs,
            journeyTypeName: journeyType.name,
            luggageTypeName: luggageType.name,
            customer: {
                id: customers.id,
                firstName: customers.firstName,
                lastName: customers.lastName,
                email: customers.email,
                phone: customers.phone,
                addressLine1: customers.addressLine1,
                addressLine2: customers.addressLine2,
                city: customers.city,
                postcode: customers.postcode,
                country: customers.country,
                notes: customers.notes,
                status: customers.status,
            },
        })
        .from(driverMovements)
        .innerJoin(movements, eq(driverMovements.movementId, movements.id))
        .innerJoin(journeys, eq(movements.journeyId, journeys.id))
        .leftJoin(addresses, eq(journeys.collectionAddressId, addresses.id))
        .leftJoin(destAddr, eq(journeys.destinationAddressId, destAddr.id))
        .leftJoin(retColAddr, eq(journeys.returnCollectionAddressId, retColAddr.id))
        .leftJoin(retDestAddr, eq(journeys.returnDestinationAddressId, retDestAddr.id))
        .leftJoin(vehicles, eq(movements.vehicleId, vehicles.id))
        .leftJoin(vehicleClasses, eq(vehicles.class, vehicleClasses.id))
        .leftJoin(vehicleType, eq(vehicles.type, vehicleType.id))
        .innerJoin(jobs, eq(journeys.jobId, jobs.id))
        .innerJoin(customers, eq(jobs.customerId, customers.id))
        .leftJoin(journeyType, eq(jobs.journeyTypeId, journeyType.id))
        .leftJoin(luggageType, eq(jobs.luggageId, luggageType.id))
        .where(and(...whereCond))
        .orderBy(asc(addresses.departureDate));

    // after rows fetched, gather journey ids
    const journeyStopsMap = new Map<number, any>();

    // Fetch stops for journeys
    const journeyIds = Array.from(new Set(rows.map(r => r.journey.id)));

    if (journeyIds.length) {
        const stopAddr = aliasedTable(addresses, "stopAddr");
        const viasRows = await db.select({
            journeyId: vias.journeyId,
            type: vias.type,
            viaId: vias.id,
            address: stopAddr,
        }).from(vias)
            .leftJoin(stopAddr, eq(vias.addressId, stopAddr.id))
            .where(inArray(vias.journeyId, journeyIds));

        for (const v of viasRows) {
            const arr = journeyStopsMap.get(v.journeyId) || [];
            arr.push(v);
            journeyStopsMap.set(v.journeyId, arr);
        }
    }

    const results = [] as any[];
    for (const r of rows) {
        const tz = await getOperatorTZ(r.job.operatorId);
        const formatDate = (d: any) => d ? toOperatorDisplay(d instanceof Date ? d : new Date(Number(d)), tz, "yyyy-MM-dd'T'HH:mm") : null;

        const formatAddr = (addr: any) => addr ? {
            id: addr.id,
            name: addr.name,
            firstLineAddress: addr.firstLineAddress,
            secondLineAddress: addr.secondLineAddress,
            country: addr.country,
            county: addr.county,
            postCode: addr.postCode,
            latitude: addr.latitude,
            longitude: addr.longitude,
            passengers: addr.passengers,
            departureDate: formatDate(addr.departureDate),
            arrivalDate: formatDate(addr.arrivalDate),
        } : null;

        results.push({
            job: {
                id: r.job.id,
                prefix: r.job.prefix,
                type: r.job.type,
                bookingStatus: r.job.bookingStatus,
                jobDate: formatDate(r.job.jobDate),
                notes: r.job.notes,
                journeyType: r.journeyTypeName,
                luggageType: r.luggageTypeName,
                customer: r.customer,
            },
            journey: {
                id: r.journey.id,
                name: r.journey.name,
                flightNumber: r.journey.flightNumber,
                isReturn: r.journey.isReturn,
                collectionAddress: formatAddr(r.collectionAddress),
                destinationAddress: formatAddr(r.destinationAddress),
                returnCollectionAddress: formatAddr(r.returnCollectionAddress),
                returnDestinationAddress: formatAddr(r.returnDestinationAddress),
                stops: (journeyStopsMap.get(r.journey.id) as Array<{ type: string; address: any }> || [])
                    .filter((stop) => stop.type === 'pickup')
                    .map((stop) => formatAddr(stop.address)),
                returnStops: (journeyStopsMap.get(r.journey.id) as Array<{ type: string; address: any }> || [])
                    .filter((stop) => stop.type === 'drop_off')
                    .map((stop) => formatAddr(stop.address)),
            },
            movement: {
                id: r.movement.id,
                price: r.movement.price,
                vat: r.movement.vat,
                vatType: r.movement.vatType,
                totalPrice: r.movement.totalPrice,
                numberOfDrivers: r.movement.numberOfDrivers,
                status: r.movement.status,
                vehicle: r.vehicle ? {
                    id: r.vehicle.id,
                    nickname: r.vehicle.nickname,
                    registrationNumber: r.vehicle.registrationNumber,
                    make: r.vehicle.make,
                    model: r.vehicle.model,
                    maxSeats: r.vehicle.maxSeats,
                    fuelType: r.vehicle.fuelType,
                    vin: r.vehicle.vin,
                    type: r.vehicle.type,
                    class: r.vehicle.class,
                    vehicleClass: r.vehicleClass ? {
                        id: r.vehicleClass.id,
                        name: r.vehicleClass.name,
                        description: r.vehicleClass.description,
                    } : null,
                    vehicleType: r.vehicleType ? {
                        id: r.vehicleType.id,
                        name: r.vehicleType.name,
                        description: r.vehicleType.description,
                    } : null,
                } : null,
            },
        });
    }

    return results;
}

export async function getDriverJobByMovementId(driverId: string, movementId: number) {
    const items = await getDriverJobs(driverId, {});
    const item = (items as any[]).find(i => i.movement.id === movementId);
    return item || null;
}

export async function updateDriverMovementStatus(driverId: string, movementId: number, status: "Accepted" | "Rejected") {
    const [assign] = await db.select().from(driverMovements)
        .where(and(eq(driverMovements.driverId, driverId), eq(driverMovements.movementId, movementId)))
        .limit(1);

    if (!assign) {
        return { success: false, message: "Movement is not assigned to this driver" } as const;
    }
    await db.update(movements)
        .set({ status, updatedAt: new Date() })
        .where(eq(movements.id, movementId))
        .returning();

    const data = await getDriverJobByMovementId(driverId, movementId);
    return { success: true, message: `Movement ${status.toLowerCase()}`, job: data } as const;
}

export async function getDriverJobsDashboard(driverId: string, filters: DriverJobsFilters = {}) {
    /* Build base where conditions */
    const whereCond = [
        eq(driverMovements.driverId, driverId),
        not(inArray(movements.status, ['Unassigned', 'Assigned'])),
    ];

    // Date filtering based on collection address departureDate
    if (filters.preset) {
        const now = new Date();

        /*
         * Always calculate preset ranges in UTC so results are consistent with
         * the UTC calculations used for custom `fromDate` / `toDate` filters.
         */

        if (filters.preset === "today") {
            // Today 00:00-23:59 (UTC)
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
            const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
            whereCond.push(between(addresses.departureDate, start, end));
        } else if (filters.preset === "currentWeek") {
            // ISO week (Mon-Sun) in UTC
            const weekday = now.getUTCDay(); // 0-6, Sunday = 0
            const mondayDiff = now.getUTCDate() - weekday + (weekday === 0 ? -6 : 1);
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), mondayDiff));
            const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000 - 1);
            whereCond.push(between(addresses.departureDate, start, end));
        } else if (filters.preset === "currentMonth") {
            const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
            const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));
            whereCond.push(between(addresses.departureDate, start, end));
        }
    } else {
        if (filters.fromDate) {
            const start = new Date(filters.fromDate);
            start.setUTCHours(0, 0, 0, 0);
            whereCond.push(gte(addresses.departureDate, start));

            // if no toDate provided, auto set to end-of-day of fromDate
            if (!filters.toDate) {
                const end = new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
                whereCond.push(lte(addresses.departureDate, end));
            }
        }
        if (filters.toDate) {
            const end = new Date(filters.toDate);
            end.setUTCHours(23, 59, 59, 999);
            whereCond.push(lte(addresses.departureDate, end));
        }
    }

    // Status filtering based on movement status
    if (filters.status) {
        if (filters.status === "Pending" || filters.status === "Dispatched") {
            // Both "Pending" and "Dispatched" map to movement status "Dispatched"
            whereCond.push(eq(movements.status, "Dispatched"));
        } else if (filters.status === "Accepted") {
            whereCond.push(eq(movements.status, "Accepted"));
        } else if (filters.status === "Rejected") {
            whereCond.push(eq(movements.status, "Rejected"));
        }
    }

    /* Query for dashboard specific fields */
    const rows = await db
        .select({
            // Job fields
            jobId: jobs.id,
            jobPrefix: jobs.prefix,
            // Journey fields
            journeyName: journeys.name,
            // Journey type
            journeyTypeName: journeyType.name,
            // Luggage type
            luggageTypeName: luggageType.name,
            // Collection address fields
            collectionName: addresses.name,
            collectionFirstLineAddress: addresses.firstLineAddress,
            collectionDepartureDate: addresses.departureDate,
            // Vehicle fields
            vehicleNickname: vehicles.nickname,
            vehicleRegistrationNumber: vehicles.registrationNumber,
            vehicleMake: vehicles.make,
            vehicleModel: vehicles.model,
            // Movement status
            movementStatus: movements.status,
            // Movement ID for reference
            movementId: movements.id,
            // Operator ID for timezone
            operatorId: jobs.operatorId,
        })
        .from(driverMovements)
        .innerJoin(movements, eq(driverMovements.movementId, movements.id))
        .innerJoin(journeys, eq(movements.journeyId, journeys.id))
        .leftJoin(addresses, eq(journeys.collectionAddressId, addresses.id))
        .leftJoin(vehicles, eq(movements.vehicleId, vehicles.id))
        .innerJoin(jobs, eq(journeys.jobId, jobs.id))
        .leftJoin(journeyType, eq(jobs.journeyTypeId, journeyType.id))
        .leftJoin(luggageType, eq(jobs.luggageId, luggageType.id))
        .where(and(...whereCond))
        .orderBy(asc(addresses.departureDate));

    // Get statistics
    const totalJobsQuery = db
        .select({ count: count() })
        .from(driverMovements)
        .innerJoin(movements, eq(driverMovements.movementId, movements.id))
        .innerJoin(journeys, eq(movements.journeyId, journeys.id))
        .leftJoin(addresses, eq(journeys.collectionAddressId, addresses.id))
        .innerJoin(jobs, eq(journeys.jobId, jobs.id))
        .where(and(...whereCond));

    const pendingJobsQuery = db
        .select({ count: count() })
        .from(driverMovements)
        .innerJoin(movements, eq(driverMovements.movementId, movements.id))
        .innerJoin(journeys, eq(movements.journeyId, journeys.id))
        .leftJoin(addresses, eq(journeys.collectionAddressId, addresses.id))
        .innerJoin(jobs, eq(journeys.jobId, jobs.id))
        .where(and(...whereCond, eq(movements.status, 'Dispatched')));

    const acceptedJobsQuery = db
        .select({ count: count() })
        .from(driverMovements)
        .innerJoin(movements, eq(driverMovements.movementId, movements.id))
        .innerJoin(journeys, eq(movements.journeyId, journeys.id))
        .leftJoin(addresses, eq(journeys.collectionAddressId, addresses.id))
        .innerJoin(jobs, eq(journeys.jobId, jobs.id))
        .where(and(...whereCond, eq(movements.status, 'Accepted')));

    // Execute all queries in parallel
    const [
        [totalJobsResult],
        [pendingJobsResult],
        [acceptedJobsResult]
    ] = await Promise.all([
        totalJobsQuery,
        pendingJobsQuery,
        acceptedJobsQuery
    ]);

    // Format results
    const results = [];
    for (const row of rows) {
        const tz = await getOperatorTZ(row.operatorId);
        const formatDate = (d: any) => d ? toOperatorDisplay(d instanceof Date ? d : new Date(Number(d)), tz, "yyyy-MM-dd'T'HH:mm") : null;

        results.push({
            id: row.jobId,
            prefix: row.jobPrefix,
            journeyTypeName: row.journeyTypeName || null,
            luggageTypeName: row.luggageTypeName || null,
            name: row.journeyName || null,
            collectionAddress: {
                name: row.collectionName || null,
                firstLineAddress: row.collectionFirstLineAddress || null,
                departureDate: formatDate(row.collectionDepartureDate),
            },
            vehicle: {
                nickname: row.vehicleNickname || null,
                registrationNumber: row.vehicleRegistrationNumber || null,
                make: row.vehicleMake || null,
                model: row.vehicleModel || null,
            },
            movementStatus: row.movementStatus,
            movementId: row.movementId,
        });
    }

    return {
        jobs: results,
        statistics: {
            totalJobs: totalJobsResult?.count || 0,
            pendingJobs: pendingJobsResult?.count || 0,
            acceptedJobs: acceptedJobsResult?.count || 0,
        },
    };
}

export async function getDriverJobByMovementIdDashboard(driverId: string, movementId: number) {
    /* Build base where conditions */
    const whereCond = [
        eq(driverMovements.driverId, driverId),
        eq(driverMovements.movementId, movementId),
        not(inArray(movements.status, ['Unassigned', 'Assigned'])),
    ];

    /* Query for dashboard specific fields */
    const [row] = await db
        .select({
            // Job fields
            jobId: jobs.id,
            jobPrefix: jobs.prefix,
            // Journey fields
            journeyName: journeys.name,
            // Journey type
            journeyTypeName: journeyType.name,
            // Luggage type
            luggageTypeName: luggageType.name,
            // Collection address fields
            collectionName: addresses.name,
            collectionFirstLineAddress: addresses.firstLineAddress,
            collectionDepartureDate: addresses.departureDate,
            // Vehicle fields
            vehicleNickname: vehicles.nickname,
            vehicleRegistrationNumber: vehicles.registrationNumber,
            vehicleMake: vehicles.make,
            vehicleModel: vehicles.model,
            // Movement status
            movementStatus: movements.status,
            // Movement ID for reference
            movementId: movements.id,
            // Operator ID for timezone
            operatorId: jobs.operatorId,
        })
        .from(driverMovements)
        .innerJoin(movements, eq(driverMovements.movementId, movements.id))
        .innerJoin(journeys, eq(movements.journeyId, journeys.id))
        .leftJoin(addresses, eq(journeys.collectionAddressId, addresses.id))
        .leftJoin(vehicles, eq(movements.vehicleId, vehicles.id))
        .innerJoin(jobs, eq(journeys.jobId, jobs.id))
        .leftJoin(journeyType, eq(jobs.journeyTypeId, journeyType.id))
        .leftJoin(luggageType, eq(jobs.luggageId, luggageType.id))
        .where(and(...whereCond))
        .limit(1);

    if (!row) {
        return null;
    }

    const tz = await getOperatorTZ(row.operatorId);
    const formatDate = (d: any) => d ? toOperatorDisplay(d instanceof Date ? d : new Date(Number(d)), tz, "yyyy-MM-dd'T'HH:mm") : null;

    return {
        id: row.jobId,
        prefix: row.jobPrefix,
        journeyTypeName: row.journeyTypeName || null,
        luggageTypeName: row.luggageTypeName || null,
        name: row.journeyName || null,
        collectionAddress: {
            name: row.collectionName || null,
            firstLineAddress: row.collectionFirstLineAddress || null,
            departureDate: formatDate(row.collectionDepartureDate),
        },
        vehicle: {
            nickname: row.vehicleNickname || null,
            registrationNumber: row.vehicleRegistrationNumber || null,
            make: row.vehicleMake || null,
            model: row.vehicleModel || null,
        },
        movementStatus: row.movementStatus,
        movementId: row.movementId,
    };
} 