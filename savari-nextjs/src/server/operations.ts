'use server';

import { and, eq, gte, ilike, inArray, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { businesses } from "~/db/schema/business-schema";
import { customers } from "~/db/schema/customer-schema";

import { drivers } from "~/db/schema/drivers-schema";
import { invoices } from "~/db/schema/invoice-schema";
import {
    addresses,
    driverMovements,
    jobs,
    journeys,
    movements,
    vias,
} from "~/db/schema/jobs-schema";
import { luggageType } from "~/db/schema/luggage-type-schema";
import { vehicleClasses } from "~/db/schema/vehicle-classes-schema";
import { vehicles } from "~/db/schema/vehicles-schema";

import { createDateRange } from "~/lib/utils/dateTimeTZ";
import { withFailSafeObject } from "~/lib/utils/security-helpers";
import { getUserSessionOrThrow } from "~/server/services/require-user";
import type { BookingStatus, JobMovementsSummary } from "~/types/entities/operations";

// Helper function to get operator timezone
async function getOperatorTimezone(operatorId: string): Promise<string> {
    const [operatorInfo] = await db
        .select({ timeZone: operator.timeZone })
        .from(operator)
        .where(eq(operator.id, operatorId))
        .limit(1);

    return operatorInfo?.timeZone || "UTC";
}

export async function getJobMovementsSummary({
    page = 1,
    limit = 10,
    search = "",
    selectedDate,
    statuses = ["Confirmed"],
}: {
    page?: number;
    limit?: number;
    search?: string;
    selectedDate?: Date | undefined;
    statuses?: BookingStatus[];
} = {}) {
    return withFailSafeObject(async (operatorId) => {
        await getUserSessionOrThrow();

        // Create aliases for all address types
        const pickupAddresses = alias(addresses, "pickup_addresses");
        const destinationAddresses = alias(addresses, "destination_addresses");
        const returnPickupAddresses = alias(addresses, "return_pickup_addresses");
        const returnDestinationAddresses = alias(addresses, "return_destination_addresses");
        const viaAddresses = alias(addresses, "via_addresses");

        // Create aliases for vehicle classes (job's required vs vehicle's actual)
        const requiredVehicleClasses = alias(vehicleClasses, "required_vehicle_classes");
        const assignedVehicleClasses = alias(vehicleClasses, "assigned_vehicle_classes");

        const jobQueryConditions: any[] = [
            eq(jobs.operatorId, operatorId),
            eq(jobs.type, "Booking"),
            inArray(jobs.bookingStatus, statuses),
        ];

        if (selectedDate) {
            // Get operator timezone for proper date handling
            const operatorTimezone = await getOperatorTimezone(operatorId);

            // Create proper date range from 00:00:00 to 23:59:59 in operator's timezone
            const { startUtc, endUtc } = createDateRange(selectedDate, selectedDate, operatorTimezone);

            jobQueryConditions.push(
                gte(pickupAddresses.departureDate, startUtc),
                lt(pickupAddresses.departureDate, endUtc)
            );
        }

        // Apply search filter if search query is provided
        const searchTerm = search.trim();
        if (searchTerm) {
            jobQueryConditions.push(
                or(
                    ilike(customers.firstName, `%${searchTerm}%`),
                    ilike(customers.lastName, `%${searchTerm}%`),
                    ilike(sql`CAST(${jobs.prefix} AS TEXT) || CAST(${jobs.id} AS TEXT)`, `%${searchTerm}%`)
                )
            );
        }

        // First, get the total count of filtered job-journey combinations
        const totalResult = await db
            .select({
                count: sql<number>`count(DISTINCT CONCAT(${jobs.id}, '-', ${journeys.id}))`,
            })
            .from(jobs)
            .innerJoin(customers, eq(jobs.customerId, customers.id))
            .innerJoin(journeys, eq(journeys.jobId, jobs.id))
            .leftJoin(pickupAddresses, eq(journeys.collectionAddressId, pickupAddresses.id))
            .where(and(...jobQueryConditions));

        const total = totalResult[0]?.count || 0;
        const totalPages = Math.ceil(total / limit);

        // Get paginated job-journey combinations
        const paginatedJobJourneyResult = await db
            .select({
                jobId: jobs.id,
                journeyId: journeys.id,
                jobStatus: jobs.bookingStatus,
                departureDate: pickupAddresses.departureDate
            })
            .from(jobs)
            .innerJoin(customers, eq(jobs.customerId, customers.id))
            .innerJoin(journeys, eq(journeys.jobId, jobs.id))
            .leftJoin(pickupAddresses, eq(journeys.collectionAddressId, pickupAddresses.id))
            .where(and(...jobQueryConditions))
            .orderBy(sql.raw(`"pickup_addresses"."departure_date" NULLS LAST`))
            .limit(limit)
            .offset((page - 1) * limit);

        const paginatedJobIds = [...new Set(paginatedJobJourneyResult.map(item => item.jobId))];
        const paginatedJourneyIds = paginatedJobJourneyResult.map(item => item.journeyId);

        if (paginatedJobIds.length === 0) {
            return {
                data: [],
                meta: {
                    page,
                    limit,
                    total,
                    totalPages,
                },
            };
        }

        // Fetch via points for the paginated journeys
        const viaPoints = await db
            .select({
                journeyId: vias.journeyId,
                type: vias.type,
                address: {
                    id: viaAddresses.id,
                    name: viaAddresses.name,
                    firstLine: viaAddresses.firstLineAddress,
                    secondLine: viaAddresses.secondLineAddress,
                    postCode: viaAddresses.postCode,
                    county: viaAddresses.county,
                    country: viaAddresses.country,
                    latitude: viaAddresses.latitude,
                    longitude: viaAddresses.longitude,
                    departureDate: viaAddresses.departureDate,
                    arrivalDate: viaAddresses.arrivalDate,
                    passengers: viaAddresses.passengers,
                }
            })
            .from(vias)
            .innerJoin(viaAddresses, eq(vias.addressId, viaAddresses.id))
            .where(inArray(vias.journeyId, paginatedJourneyIds));

        // Group via points by journey and type
        const viaPointsByJourney = viaPoints.reduce((acc, via) => {
            if (!acc[via.journeyId]) {
                acc[via.journeyId] = { pickups: [], dropOffs: [] };
            }
            if (via.type === 'pickup') {
                acc[via.journeyId].pickups.push(via.address);
            } else if (via.type === 'drop_off') {
                acc[via.journeyId].dropOffs.push(via.address);
            }
            return acc;
        }, {} as Record<number, { pickups: any[], dropOffs: any[] }>);

        // Fetch the full data for the paginated job-journey combinations
        const rows = await db
            .select({
                job: jobs,
                invoice: invoices,
                movement: movements,
                journey: journeys,

                // Complete pickup address data
                pickup: {
                    id: pickupAddresses.id,
                    name: pickupAddresses.name,
                    firstLine: pickupAddresses.firstLineAddress,
                    secondLine: pickupAddresses.secondLineAddress,
                    postCode: pickupAddresses.postCode,
                    county: pickupAddresses.county,
                    country: pickupAddresses.country,
                    latitude: pickupAddresses.latitude,
                    longitude: pickupAddresses.longitude,
                    departureDate: pickupAddresses.departureDate,
                    arrivalDate: pickupAddresses.arrivalDate,
                    passengers: pickupAddresses.passengers,
                },

                // Complete destination address data
                destination: {
                    id: destinationAddresses.id,
                    name: destinationAddresses.name,
                    firstLine: destinationAddresses.firstLineAddress,
                    secondLine: destinationAddresses.secondLineAddress,
                    postCode: destinationAddresses.postCode,
                    county: destinationAddresses.county,
                    country: destinationAddresses.country,
                    latitude: destinationAddresses.latitude,
                    longitude: destinationAddresses.longitude,
                    departureDate: destinationAddresses.departureDate,
                    arrivalDate: destinationAddresses.arrivalDate,
                    passengers: destinationAddresses.passengers,
                },

                // Return journey pickup address data
                returnPickup: {
                    id: returnPickupAddresses.id,
                    name: returnPickupAddresses.name,
                    firstLine: returnPickupAddresses.firstLineAddress,
                    secondLine: returnPickupAddresses.secondLineAddress,
                    postCode: returnPickupAddresses.postCode,
                    county: returnPickupAddresses.county,
                    country: returnPickupAddresses.country,
                    latitude: returnPickupAddresses.latitude,
                    longitude: returnPickupAddresses.longitude,
                    departureDate: returnPickupAddresses.departureDate,
                    arrivalDate: returnPickupAddresses.arrivalDate,
                    passengers: returnPickupAddresses.passengers,
                },

                // Return journey destination address data
                returnDestination: {
                    id: returnDestinationAddresses.id,
                    name: returnDestinationAddresses.name,
                    firstLine: returnDestinationAddresses.firstLineAddress,
                    secondLine: returnDestinationAddresses.secondLineAddress,
                    postCode: returnDestinationAddresses.postCode,
                    county: returnDestinationAddresses.county,
                    country: returnDestinationAddresses.country,
                    latitude: returnDestinationAddresses.latitude,
                    longitude: returnDestinationAddresses.longitude,
                    departureDate: returnDestinationAddresses.departureDate,
                    arrivalDate: returnDestinationAddresses.arrivalDate,
                    passengers: returnDestinationAddresses.passengers,
                },

                driver: {
                    id: drivers.id,
                    firstName: drivers.firstName,
                    lastName: drivers.lastName,
                    // notes: driverMovements.notes, // Commented out - column doesn't exist in live DB
                },
                vehicle: {
                    id: vehicles.id,
                    nickname: vehicles.nickname,
                    registrationNumber: vehicles.registrationNumber,
                    class: vehicles.class,
                    className: assignedVehicleClasses.name,
                },

                customer: {
                    id: customers.id,
                    firstName: customers.firstName,
                    lastName: customers.lastName,
                },
                business: {
                    name: businesses.name,
                },

                // Required vehicle class from job
                requiredVehicleClass: {
                    id: requiredVehicleClasses.id,
                    name: requiredVehicleClasses.name,
                    description: requiredVehicleClasses.description,
                },

                // Luggage type from job
                luggageType: {
                    id: luggageType.id,
                    name: luggageType.name,
                    description: luggageType.description,
                },
            })
            .from(jobs)
            .leftJoin(invoices, eq(invoices.customerId, jobs.customerId))
            .innerJoin(journeys, eq(journeys.jobId, jobs.id))
            .leftJoin(pickupAddresses, eq(journeys.collectionAddressId, pickupAddresses.id))
            .leftJoin(destinationAddresses, eq(journeys.destinationAddressId, destinationAddresses.id))
            .leftJoin(returnPickupAddresses, eq(journeys.returnCollectionAddressId, returnPickupAddresses.id))
            .leftJoin(returnDestinationAddresses, eq(journeys.returnDestinationAddressId, returnDestinationAddresses.id))
            .innerJoin(movements, eq(movements.journeyId, journeys.id))
            .leftJoin(driverMovements, eq(driverMovements.movementId, movements.id))
            .leftJoin(drivers, eq(drivers.id, driverMovements.driverId))
            .leftJoin(vehicles, eq(vehicles.id, movements.vehicleId))
            .leftJoin(assignedVehicleClasses, eq(assignedVehicleClasses.id, vehicles.class))
            .leftJoin(requiredVehicleClasses, eq(requiredVehicleClasses.id, jobs.vehicleClassId))
            .leftJoin(luggageType, eq(luggageType.id, jobs.luggageId))
            .innerJoin(customers, eq(jobs.customerId, customers.id))
            .leftJoin(businesses, eq(customers.businessId, businesses.id))

            .where(and(
                eq(jobs.operatorId, operatorId),
                inArray(jobs.id, paginatedJobIds),
                inArray(journeys.id, paginatedJourneyIds)
            ))
            .orderBy(sql.raw(`"pickup_addresses"."departure_date" NULLS LAST`));

        // Group by job-journey combination (each journey gets its own entry)
        const grouped = new Map<string, JobMovementsSummary>();

        for (const row of rows) {
            const job = row.job;
            const journey = row.journey;
            const movement = row.movement;
            const pickup = row.pickup;
            const destination = row.destination;
            const returnPickup = row.returnPickup;
            const returnDestination = row.returnDestination;
            const driver = row.driver;
            const vehicle = row.vehicle;

            // Use composite key: `${jobId}-${journeyId}` to create separate entries for each journey
            const groupKey = `${job.id}-${journey.id}`;

            if (!grouped.has(groupKey)) {
                const journeyViaPoints = viaPointsByJourney[journey.id] || { pickups: [], dropOffs: [] };

                grouped.set(groupKey, {
                    jobId: `${job.prefix ?? ""}`, // prefix holds "B" or other tag
                    id: job.id,
                    customer: `${row.customer.firstName ?? ""} ${row.customer.lastName ?? ""}`.trim() || "Unknown Customer",
                    customerId: row.customer.id,
                    customerBusiness: row.business?.name ?? undefined,
                    customerReference: job.customerReference ?? undefined,
                    bookingStatus: job.bookingStatus ?? "New",
                    invoiceStatus: row.invoice?.status ?? "Unpaid",
                    journeys: [
                        {
                            id: journey.id,
                            isReturn: journey.isReturn,
                            flightNumber: journey.flightNumber,
                            name: journey.name,
                            notes: journey.notes,

                            // Required vehicle class and luggage from job
                            vehicleClass: row.requiredVehicleClass,
                            luggageTypes: row.luggageType ? [row.luggageType] : [],

                            // Complete address information
                            pickup: pickup,
                            destination: destination,
                            returnPickup: returnPickup,
                            returnDestination: returnDestination,

                            // Via points
                            viaPickups: journeyViaPoints.pickups,
                            viaDropOffs: journeyViaPoints.dropOffs,

                            movements: [],
                        }
                    ],
                });
            }

            const jobSummary = grouped.get(groupKey)!;
            const journeySummary = jobSummary.journeys[0]; // Only one journey per grouped entry

            // Check if movement already added
            let movementSummary = journeySummary.movements.find(m => m.id === movement.id);
            if (!movementSummary) {
                movementSummary = {
                    id: movement.id,
                    dateTime: pickup?.departureDate instanceof Date ? pickup.departureDate.toISOString() : "",
                    pickup: pickup?.name ?? "",
                    destination: destination?.name ?? "",
                    driver: [],
                    vehicle: [],
                    pass: pickup?.passengers ?? 0,
                    status: movement.status ?? "Unassigned",
                };
                journeySummary.movements.push(movementSummary);
            }

            // Add driver if not already added
            if (driver?.id && !movementSummary.driver.some(d => d.id === driver.id)) {
                movementSummary.driver.push({
                    id: driver.id,
                    firstName: driver.firstName,
                    lastName: driver.lastName,
                    notes: driver.notes || "",
                });
            }

            // Add vehicle if not already added
            if (vehicle?.id && !movementSummary.vehicle.some(v => v.id === vehicle.id)) {
                movementSummary.vehicle.push({
                    id: vehicle.id,
                    registrationNumber: vehicle.registrationNumber,
                    nickname: vehicle.nickname ?? null,
                    class: vehicle.class ?? null,
                    className: vehicle.className ?? null,
                });
            }
        }

        // Convert to array and maintain the order from pagination query
        const data: JobMovementsSummary[] = [];

        // Process in the order they were paginated
        for (const item of paginatedJobJourneyResult) {
            const groupKey = `${item.jobId}-${item.journeyId}`;
            const jobSummary = grouped.get(groupKey);
            if (jobSummary) {
                data.push(jobSummary);
            }
        }

        // Sort movements inside each journey
        for (const jobSummary of data) {
            const journey = jobSummary.journeys[0];
            journey.movements.sort((a, b) => {
                const aTime = new Date(a.dateTime).getTime();
                const bTime = new Date(b.dateTime).getTime();
                return aTime - bTime;
            });
        }

        return {
            data,
            meta: {
                page,
                limit,
                total,
                totalPages,
                                summary: {
                    totalJobs: paginatedJobIds.length,
                    totalJourneys: paginatedJourneyIds.length,
                    viaPointsFound: Object.keys(viaPointsByJourney).length,
                }
            }
        };
    });
}

export async function assignMovementToDriverAndVehicle(
    movementId: number,
    driverId?: string,
    vehicleId?: string,
    notes?: string

): Promise<{
    success: boolean;
    message: string;
    driver?: any;
    vehicle?: any;
    status?: string;
    jobMovements?: any[];
}> {
    try {
        await getUserSessionOrThrow();

        if (!driverId && !vehicleId) {
            return { success: false, message: "No driverId or vehicleId provided for assignment." };
        }

        let assignedDriver = null;
        let assignedVehicle = null;
        let newStatus: string | undefined = undefined;

        // --- Step 1: Update vehicle (no effect on status) ---
        if (vehicleId) {
            await db.update(movements)
                .set({
                    vehicleId,
                    updatedAt: new Date(),
                })
                .where(eq(movements.id, movementId));

            const vehicleResult = await db
                .select()
                .from(vehicles)
                .where(eq(vehicles.id, vehicleId))
                .limit(1);

            if (vehicleResult[0]) {
                assignedVehicle = {
                    id: vehicleResult[0].id,
                    name: vehicleResult[0].nickname || vehicleResult[0].registrationNumber,
                    registrationNumber: vehicleResult[0].registrationNumber,
                    nickname: vehicleResult[0].nickname,
                };
            }
        }

        // --- Step 2: Assign driver and update status ---
        if (driverId) {
            // First, check if the movement already has any driver assigned
            const existingDrivers = await db
                .select({ driverId: driverMovements.driverId })
                .from(driverMovements)
                .where(eq(driverMovements.movementId, movementId));

            if (existingDrivers.length > 0) {
                // If drivers exist, replace them with the new driver
                // First delete all existing driver assignments for this movement
                await db.delete(driverMovements)
                    .where(eq(driverMovements.movementId, movementId));

                // Then insert the new driver assignment
                await db.insert(driverMovements)
                    .values({
                        movementId,
                        driverId,
                        notes: notes || null,
                        createdAt: new Date(),
                    });
            } else {
                // No existing drivers, just insert the new one
                await db.insert(driverMovements)
                    .values({
                        movementId,
                        driverId,
                        notes: notes || null,
                        createdAt: new Date(),
                    });
            }

            const driverResult = await db
                .select()
                .from(drivers)
                .where(eq(drivers.id, driverId))
                .limit(1);

            if (driverResult[0]) {
                assignedDriver = {
                    id: driverResult[0].id,
                    name: `${driverResult[0].firstName} ${driverResult[0].lastName}`.trim(),
                    firstName: driverResult[0].firstName,
                    lastName: driverResult[0].lastName,
                };
            }

            // Check how many drivers are assigned to this movement (should be 1 after our logic)
            const driverCount = await db
                .select({ count: sql<number>`count(*)` })
                .from(driverMovements)
                .where(eq(driverMovements.movementId, movementId));

            const hasDriver = (driverCount[0]?.count || 0) > 0;
            newStatus = hasDriver ? "Assigned" : "Unassigned";

            await db.update(movements)
                .set({
                    status: newStatus,
                    updatedAt: new Date(),
                })
                .where(eq(movements.id, movementId));
        }

        // --- Step 3: Fetch jobId and job movements summary ---
        const jobIdResult = await db
            .select({ jobId: journeys.jobId })
            .from(movements)
            .innerJoin(journeys, eq(journeys.id, movements.journeyId))
            .where(eq(movements.id, movementId))
            .limit(1);

        let jobMovements: any[] = [];

        if (jobIdResult[0]) {
            const pickupAddresses = alias(addresses, "pickup_addresses");
            const destinationAddresses = alias(addresses, "destination_addresses");

            const movementsResult = await db
                .select({
                    movement: movements,
                    journey: journeys,
                    pickup: {
                        id: pickupAddresses.id,
                        name: pickupAddresses.name,
                        departureDate: pickupAddresses.departureDate,
                        passengers: pickupAddresses.passengers,
                    },
                    destination: {
                        id: destinationAddresses.id,
                        name: destinationAddresses.name,
                    },
                    driver: {
                        id: drivers.id,
                        firstName: drivers.firstName,
                        lastName: drivers.lastName,
                    },
                    vehicle: {
                        id: vehicles.id,
                        registrationNumber: vehicles.registrationNumber,
                    },
                })
                .from(movements)
                .innerJoin(journeys, eq(journeys.id, movements.journeyId))
                .leftJoin(pickupAddresses, eq(journeys.collectionAddressId, pickupAddresses.id))
                .leftJoin(destinationAddresses, eq(journeys.destinationAddressId, destinationAddresses.id))
                .leftJoin(driverMovements, eq(driverMovements.movementId, movements.id))
                .leftJoin(drivers, eq(drivers.id, driverMovements.driverId))
                .leftJoin(vehicles, eq(vehicles.id, movements.vehicleId))
                .where(eq(journeys.jobId, jobIdResult[0].jobId))
                .orderBy(sql.raw(`"pickup_addresses"."departure_date" NULLS LAST`));

            const grouped = new Map<number, any>();

            for (const row of movementsResult) {
                const { movement, pickup, destination, driver, vehicle } = row;

                if (!grouped.has(movement.id)) {
                    grouped.set(movement.id, {
                        id: movement.id,
                        dateTime: pickup?.departureDate instanceof Date ? pickup.departureDate.toISOString() : "",
                        pickup: pickup?.name ?? "",
                        destination: destination?.name ?? "",
                        driver: [],
                        vehicle: [],
                        pass: pickup?.passengers ?? 0,
                        status: movement.status ?? "Unassigned",
                    });
                }

                const summary = grouped.get(movement.id);

                if (driver?.id && !summary.driver.some((d: any) => d.id === driver.id)) {
                    summary.driver.push({
                        id: driver.id,
                        firstName: driver.firstName,
                        lastName: driver.lastName,
                        notes: driver.notes || "",
                    });
                }

                if (vehicle?.id && !summary.vehicle.some((v: any) => v.id === vehicle.id)) {
                    summary.vehicle.push({
                        id: vehicle.id,
                        registrationNumber: vehicle.registrationNumber,
                    });
                }
            }

            jobMovements = Array.from(grouped.values()).sort((a, b) => {
                return new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime();
            });
        }

        return {
            success: true,
            message: driverId
                ? "Movement assigned."
                : vehicleId
                    ? "Vehicle assigned."
                    : "",
            driver: assignedDriver,
            vehicle: assignedVehicle,
            status: newStatus,
            jobMovements,
        };

    } catch (error) {
        return {
            success: false,
            message: `Failed to assign movement: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

export async function unassignMovement(
    movementId: number,
    options: { driverId?: string; vehicleId?: string; notes?: string }
): Promise<{ success: boolean; message: string; jobMovements?: any[] }> {
    try {
        await getUserSessionOrThrow();

        const { driverId, vehicleId } = options;

        // Ensure at least one ID is provided
        if (!driverId && !vehicleId) {
            return { success: false, message: "No driverId or vehicleId provided for unassignment." };
        }

        // Prepare the updates for the movement record.
        // The status is always set to 'Unassigned' when this function is called.
        const updates: any = {
            updatedAt: new Date(),
            // status: 'Unassigned',
        };

        // If a vehicle is being unassigned, also set its ID to null.
        if (vehicleId) {
            updates.vehicleId = null;
        }
        // Only set status to 'Unassigned' if the driver is being unassigned
        if (driverId) {
            updates.status = 'Unassigned';
        }

        // Apply the status and vehicle updates to the movement table.
        await db.update(movements)
            .set(updates)
            .where(eq(movements.id, movementId));

        // If a driver is being unassigned, delete the corresponding record
        // from the driverMovements join table.
        if (driverId) {
            await db.delete(driverMovements).where(
                and(
                    eq(driverMovements.movementId, movementId),
                    eq(driverMovements.driverId, driverId)
                )
            );
        }

        // Get the jobId for this movement and return sorted movements
        const jobIdResult = await db
            .select({
                jobId: journeys.jobId,
            })
            .from(movements)
            .innerJoin(journeys, eq(journeys.id, movements.journeyId))
            .where(eq(movements.id, movementId))
            .limit(1);

        let jobMovements: any[] = [];
        if (jobIdResult[0]) {
            // Fetch all movements for this job in the same sorted order as getJobMovementsSummary
            const pickupAddresses = alias(addresses, "pickup_addresses");
            const destinationAddresses = alias(addresses, "destination_addresses");

            const movementsResult = await db
                .select({
                    movement: movements,
                    journey: journeys,
                    pickup: {
                        id: pickupAddresses.id,
                        name: pickupAddresses.name,
                        departureDate: pickupAddresses.departureDate,
                        passengers: pickupAddresses.passengers,
                    },
                    destination: {
                        id: destinationAddresses.id,
                        name: destinationAddresses.name,
                    },
                    driver: {
                        id: drivers.id,
                        firstName: drivers.firstName,
                        lastName: drivers.lastName,
                        // notes: driverMovements.notes, // Commented out - column doesn't exist in live DB
                    },
                    vehicle: {
                        id: vehicles.id,
                        registrationNumber: vehicles.registrationNumber,
                    },
                })
                .from(movements)
                .innerJoin(journeys, eq(journeys.id, movements.journeyId))
                .leftJoin(pickupAddresses, eq(journeys.collectionAddressId, pickupAddresses.id))
                .leftJoin(destinationAddresses, eq(journeys.destinationAddressId, destinationAddresses.id))
                .leftJoin(driverMovements, eq(driverMovements.movementId, movements.id))
                .leftJoin(drivers, eq(drivers.id, driverMovements.driverId))
                .leftJoin(vehicles, eq(vehicles.id, movements.vehicleId))
                .where(eq(journeys.jobId, jobIdResult[0].jobId))
                .orderBy(sql.raw(`"pickup_addresses"."departure_date" NULLS LAST`));

            // Group movements and apply the same logic as getJobMovementsSummary
            const grouped = new Map<number, any>();

            for (const row of movementsResult) {
                const movement = row.movement;
                const pickup = row.pickup;
                const destination = row.destination;
                const driver = row.driver;
                const vehicle = row.vehicle;

                if (!grouped.has(movement.id)) {
                    grouped.set(movement.id, {
                        id: movement.id,
                        dateTime: pickup?.departureDate instanceof Date ? pickup.departureDate.toISOString() : "",
                        pickup: pickup?.name ?? "",
                        destination: destination?.name ?? "",
                        driver: [],
                        vehicle: [],
                        pass: pickup?.passengers ?? 0,
                        status: movement.status ?? "Unassigned",
                    });
                }

                const movementSummary = grouped.get(movement.id)!;

                if (driver?.id && !movementSummary.driver.some((d: any) => d.id === driver.id)) {
                    movementSummary.driver.push({
                        id: driver.id,
                        firstName: driver.firstName,
                        lastName: driver.lastName,
                        notes: driver.notes || "",
                    });
                }

                if (vehicle?.id && !movementSummary.vehicle.some((v: any) => v.id === vehicle.id)) {
                    movementSummary.vehicle.push({
                        id: vehicle.id,
                        registrationNumber: vehicle.registrationNumber,
                    });
                }
            }

            jobMovements = Array.from(grouped.values());

            // Sort movements by dateTime (ascending) - same as getJobMovementsSummary
            jobMovements.sort((a, b) => {
                const aTime = new Date(a.dateTime).getTime();
                const bTime = new Date(b.dateTime).getTime();
                return aTime - bTime;
            });
        }

        return {
            success: true,
            message: driverId ? "Movement has been unassigned successfully." : "",
            jobMovements,
        };


    } catch (error) {
        return {
            success: false,
            message: `Failed to unassign movement: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

export async function dispatchMovementsByIds(
    movementIds: number[]
): Promise<{ success: boolean; updated: number; message: string }> {
    try {
        await getUserSessionOrThrow();

        if (!movementIds.length) {
            return {
                success: false,
                updated: 0,
                message: "No movement IDs provided.",
            };
        }

        // Update movements to 'Dispatched' status
        const result = await db
            .update(movements)
            .set({
                status: "Dispatched",
                updatedAt: new Date(),
            })
            .where(inArray(movements.id, movementIds));

        const affectedRows = Number(result.rowCount ?? 0);

        return {
            success: true,
            updated: affectedRows,
            message: `Successfully dispatched ${affectedRows} movement(s).`,
        };
    } catch (error) {
        return {
            success: false,
            updated: 0,
            message: `Failed to dispatch movements: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

export async function acceptMovementsByIds(
    movementIds: number[]
): Promise<{ success: boolean; updated: number; message: string }> {
    try {
        await getUserSessionOrThrow();

        if (!movementIds.length) {
            return {
                success: false,
                updated: 0,
                message: "No movement IDs provided.",
            };
        }

        // Update movements to 'Accepted' status
        const result = await db
            .update(movements)
            .set({
                status: "Accepted",
                updatedAt: new Date(),
            })
            .where(inArray(movements.id, movementIds));

        const affectedRows = Number(result.rowCount ?? 0);

        return {
            success: true,
            updated: affectedRows,
            message: `Successfully accepted ${affectedRows} movement(s).`,
        };
    } catch (error) {
        return {
            success: false,
            updated: 0,
            message: `Failed to accept movements: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

export async function resetMovements(movementIds: number[]) {
    try {
        await getUserSessionOrThrow();

        if (!movementIds?.length) {
            return {
                success: false,
                updated: 0,
                message: "No movement IDs provided.",
            };
        }

        // First, get movements that are currently "Assigned" 
        const assignedMovements = await db
            .select({ id: movements.id })
            .from(movements)
            .where(
                and(
                    inArray(movements.id, movementIds),
                    eq(movements.status, "Assigned")
                )
            );

        const assignedMovementIds = assignedMovements.map(m => m.id);

        if (assignedMovementIds.length === 0) {
            return {
                success: false,
                updated: 0,
                message: "No assigned movements found to reset.",
            };
        }

        // Delete driver assignments for these movements
        await db
            .delete(driverMovements)
            .where(inArray(driverMovements.movementId, assignedMovementIds));

        // Update movements to reset status and clear vehicle assignment
        const result = await db
            .update(movements)
            .set({
                status: "Unassigned",
                vehicleId: null,
                updatedAt: new Date(),
            })
            .where(inArray(movements.id, assignedMovementIds));

        const affectedRows = Number(result.rowCount ?? 0);

        return {
            success: true,
            updated: affectedRows,
            message: `Successfully reset ${affectedRows} movement(s).`,
        };

    } catch (error) {
        return {
            success: false,
            updated: 0,
            message: `Failed to reset movements: ${error instanceof Error ? error.message : String(error)}`,
        };
    }
}

export async function bulkAllocateDriverAndVehicle({
    movementIds,
    driverId,
    vehicleId,
}: {
    movementIds: number[];
    driverId?: string;
    vehicleId?: string;
}): Promise<{
    success: boolean;
    message: string;
    updated: number;
}> {
    try {
        await getUserSessionOrThrow();

        if (!movementIds.length) {
            return {
                success: false,
                message: "No movement IDs provided.",
                updated: 0,
            };
        }

        if (!driverId && !vehicleId) {
            return {
                success: false,
                message: "No driverId or vehicleId provided for assignment.",
                updated: 0,
            };
        }

        let updatedCount = 0;

        // Step 1: Update vehicles for all movements (if vehicleId provided)
        if (vehicleId) {
            const vehicleResult = await db
                .update(movements)
                .set({
                    vehicleId,
                    updatedAt: new Date(),
                })
                .where(inArray(movements.id, movementIds));

            updatedCount = Number(vehicleResult.rowCount ?? 0);
        }

        // Step 2: Assign driver and update status (if driverId provided)
        if (driverId) {
            // Insert driver assignments for all movements
            const driverAssignments = movementIds.map(movementId => ({
                movementId,
                driverId,
                createdAt: new Date(),
            }));

            await db.insert(driverMovements)
                .values(driverAssignments)
                .onConflictDoNothing({
                    target: [driverMovements.movementId, driverMovements.driverId],
                });

            // Update movement status to "Assigned" for all movements
            const statusResult = await db
                .update(movements)
                .set({
                    status: "Assigned",
                    updatedAt: new Date(),
                })
                .where(inArray(movements.id, movementIds));

            updatedCount = Math.max(updatedCount, Number(statusResult.rowCount ?? 0));
        }

        // Get driver and vehicle names for the success message
        let entityName = "";
        if (driverId && vehicleId) {
            const [driverResult, vehicleResult] = await Promise.all([
                db.select().from(drivers).where(eq(drivers.id, driverId)).limit(1),
                db.select().from(vehicles).where(eq(vehicles.id, vehicleId)).limit(1)
            ]);

            const driverName = driverResult[0]
                ? `${driverResult[0].firstName} ${driverResult[0].lastName}`.trim()
                : "Unknown Driver";
            const vehicleName = vehicleResult[0]
                ? vehicleResult[0].nickname || vehicleResult[0].registrationNumber
                : "Unknown Vehicle";

            entityName = `${driverName} and ${vehicleName}`;
        } else if (driverId) {
            const driverResult = await db
                .select()
                .from(drivers)
                .where(eq(drivers.id, driverId))
                .limit(1);

            entityName = driverResult[0]
                ? `${driverResult[0].firstName} ${driverResult[0].lastName}`.trim()
                : "Unknown Driver";
        } else if (vehicleId) {
            const vehicleResult = await db
                .select()
                .from(vehicles)
                .where(eq(vehicles.id, vehicleId))
                .limit(1);

            entityName = vehicleResult[0]
                ? vehicleResult[0].nickname || vehicleResult[0].registrationNumber
                : "Unknown Vehicle";
        }

        return {
            success: true,
            message: `Successfully assigned ${entityName} to ${updatedCount} movement${updatedCount > 1 ? "s" : ""}.`,
            updated: updatedCount,
        };

    } catch (error) {
        return {
            success: false,
            message: `Failed to bulk assign: ${error instanceof Error ? error.message : String(error)}`,
            updated: 0,
        };
    }
}

export async function bulkUnAllocateDriverAndVehicle({
    movementIds,
    type,
}: {
    movementIds: number[];
    type: "driver" | "vehicle" | "both";
}): Promise<{
    success: boolean;
    message: string;
    updated: number;
}> {
    try {
        await getUserSessionOrThrow();

        if (!movementIds.length) {
            return {
                success: false,
                message: "No movement IDs provided.",
                updated: 0,
            };
        }

        let updatedCount = 0;
        const updates: any = {
            updatedAt: new Date(),
        };

        // Handle driver unassignment
        if (type === "driver" || type === "both") {
            // Remove all driver assignments
            await db
                .delete(driverMovements)
                .where(inArray(driverMovements.movementId, movementIds));

            // Set status to "Unassigned"
            updates.status = "Unassigned";
        }

        // Handle vehicle unassignment
        if (type === "vehicle" || type === "both") {
            updates.vehicleId = null;
        }

        // Update movements
        const result = await db
            .update(movements)
            .set(updates)
            .where(inArray(movements.id, movementIds));

        updatedCount = Number(result.rowCount ?? 0);

        let message = "";
        switch (type) {
            case "driver":
                message = `Successfully unassigned drivers from ${updatedCount} movement${updatedCount > 1 ? "s" : ""}.`;
                break;
            case "vehicle":
                message = `Successfully unassigned vehicles from ${updatedCount} movement${updatedCount > 1 ? "s" : ""}.`;
                break;
            case "both":
                message = `Successfully unassigned drivers and vehicles from ${updatedCount} movement${updatedCount > 1 ? "s" : ""}.`;
                break;
            default:
                message = `Successfully unassigned from ${updatedCount} movement${updatedCount > 1 ? "s" : ""}.`;
        }

        return {
            success: true,
            message,
            updated: updatedCount,
        };

    } catch (error) {
        return {
            success: false,
            message: `Failed to bulk unassign: ${error instanceof Error ? error.message : String(error)}`,
            updated: 0,
        };
    }
}

export async function markAsComplete(
    movementIds: number[]
): Promise<{ success: boolean; updated: number; message: string }> {
    try {
        await getUserSessionOrThrow();
        // debug check
        if (!movementIds.length) {
            return {
                success: false,
                updated: 0,
                message: "No movement IDs provided."
            }
        }
        // update movements status to completed
        const result = await db
            .update(movements)
            .set({
                status: "Completed",
                updatedAt: new Date()
            })
            .where(inArray(movements.id, movementIds))
        const affectedRows = Number(result.rowCount ?? 0)
        return {
            success: true,
            updated: affectedRows,
            message: `${affectedRows} movement(s) successfully marked as completed. `,
        }
    } catch (error) {
        return {
            success: false,
            updated: 0,
            message: `Failed to accept movements: ${error instanceof Error ? error.message : String(error)}`,
        }
    }
}
export async function markAsIncomplete(
    movementIds: number[]
): Promise<{ success: boolean; updated: number; message: string }> {
    try {
        await getUserSessionOrThrow();
        // debug check
        if (!movementIds.length) {
            return {
                success: false,
                updated: 0,
                message: "No movement IDs provided."
            }
        }
        // update movements status to completed
        const result = await db
            .update(movements)
            .set({
                status: "Accepted",
                updatedAt: new Date()
            })
            .where(inArray(movements.id, movementIds))
        const affectedRows = Number(result.rowCount ?? 0)
        return {
            success: true,
            updated: affectedRows,
            message: `${affectedRows} movement(s) successfully marked as Incompleted. `,
        }
    } catch (error) {
        return {
            success: false,
            updated: 0,
            message: `Failed to accept movements: ${error instanceof Error ? error.message : String(error)}`,
        }
    }
}