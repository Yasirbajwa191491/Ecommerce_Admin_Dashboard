"use server";

import { and, asc, avg, count, desc, eq, gte, ilike, inArray, isNull, lte, or, sql, SQL, sum } from "drizzle-orm";
import { z } from 'zod';
import { sendQuoteAcceptanceNotification, sendQuoteDeclineNotification } from '~/components/features/email/quote-notifications';
import { db } from "~/db/drizzle";
import { businesses } from "~/db/schema/business-schema";
import { customers } from "~/db/schema/customer-schema";
import { drivers } from "~/db/schema/drivers-schema";
import { addresses, driverMovements, generateJobPrefix, jobs, journeys, movements, vias, type ViaType } from "~/db/schema/jobs-schema";
import { journey as journeyType } from "~/db/schema/journey-type-schema";
import { source } from "~/db/schema/source-schema";
import { vehicleClasses } from "~/db/schema/vehicle-classes-schema";
import { vehicles } from "~/db/schema/vehicles-schema";
import { calculateVAT, fromCents, toCents } from "~/lib/utils/financial";
import { getBaseUrl } from "~/lib/utils/payment-urls";
import {
    logSecurityEvent,
    withFailSafeObject,
} from "~/lib/utils/security-helpers";
import {
    addressSchema,
    createJobSchema,
    getJobsSchema,
    journeySchema,
    movementSchema,
    type AddressInput,
    type CreateJobInput,
    type JourneyInput,
    type MovementInput,
} from "~/lib/validations/jobs";
import { getUserSessionOrThrow } from "~/server/services/require-user";
import type { BookingStatus, Job } from "~/types";

export async function createJobAddress(data: AddressInput): Promise<any> {
    try {
        const validatedData = addressSchema.parse(data);
        // Remove the id field for new address creation since it's auto-generated
        const { id, ...addressDataWithoutId } = validatedData;
        const [newAddress] = await db
            .insert(addresses)
            .values(addressDataWithoutId)
            .returning();
        return newAddress?.id;
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

export async function createJobMovements(data: MovementInput) {
    try {
        const validatedData = movementSchema.parse(data);
        const [newMovement] = await db
            .insert(movements)
            .values(validatedData as any)
            .returning();
        return newMovement?.id;
    } catch (error) {
    }
}

export async function createJobJourney(
    data: JourneyInput,
    jobId: number,
): Promise<any> {
    try {
        const validatedData = journeySchema.parse(data);

        const journey: any = {
            jobId: jobId,
            flightNumber: validatedData.flightNumber || "",
            isFlightEnabled: validatedData.isFlightEnabled || false,
            isReturn: validatedData.return,
            name: validatedData.name,
            totalPrice: toCents(validatedData.totalPrice),
            collectionAddressId: await createJobAddress(validatedData.collection),
            destinationAddressId: await createJobAddress(validatedData.destination),
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        if (validatedData.return) {
            journey.returnCollectionAddressId = await createJobAddress(
                validatedData.returnCollection as AddressInput,
            );
            journey.returnDestinationAddressId = await createJobAddress(
                validatedData.returnDestination as AddressInput,
            );
        }

        const [newJourney] = await db.insert(journeys).values(journey).returning();

        if (validatedData.stops) {
            for (const stop of validatedData.stops) {
                const via = {
                    journeyId: newJourney?.id as number,
                    addressId: await createJobAddress(stop as AddressInput),
                    type: "pickup" as ViaType,
                };
                await db.insert(vias).values(via).returning();
            }
        }

        if (validatedData.return && validatedData.returnStops) {
            for (const stop of validatedData.returnStops) {
                const via = {
                    journeyId: newJourney?.id as number,
                    addressId: await createJobAddress(stop as AddressInput),
                    type: "drop_off" as ViaType,
                };
                await db.insert(vias).values(via).returning();
            }
        }

        if (validatedData.movements) {
            for (const item of validatedData.movements) {
                const movement = {
                    journeyId: newJourney?.id as number,
                    vehicleTypeId: item.vehicleTypeId,
                    price: toCents(item.price),
                    vat: item.vat,
                    vatType: item.vatType,
                    totalPrice: toCents(item.totalPrice),
                    numberOfDrivers: item.numberOfDrivers,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                };
                await db
                    .insert(movements)
                    .values(movement as any)
                    .returning();
            }
        }

        return newJourney?.id;
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

export async function createJob(data: CreateJobInput): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_ACCESS", { operatorId, action: "create" });

        try {
            const user = await getUserSessionOrThrow();

            // Validate the input data
            const validatedData = createJobSchema.parse(data);

            // Verify customer exists and belongs to operator
            const customer = await db
                .select({ id: customers.id })
                .from(customers)
                .where(
                    and(
                        eq(customers.id, validatedData.customerId),
                        eq(customers.operatorId, operatorId),
                        isNull(customers.deletedAt),
                    ),
                )
                .limit(1);

            if (customer.length === 0) {
                throw new Error(
                    "Customer not found or does not belong to your organization",
                );
            }

            const jobData = {
                operatorId: operatorId ?? "missing",
                sourceId: validatedData.sourceId,
                customerId: validatedData.customerId,
                customerReference: validatedData.customerReference,
                vehicleClassId: validatedData.vehicleClassId,
                quoteStatus: validatedData.quoteStatus,
                bookingStatus: validatedData.bookingStatus,
                jobDate: validatedData.jobDate,
                type: validatedData.type,
                totalPrice: toCents(validatedData.totalPrice),
                journeyTypeId:
                    validatedData.journeyTypeId &&
                        validatedData.journeyTypeId.trim() !== ""
                        ? validatedData.journeyTypeId
                        : null,
                luggageId:
                    validatedData.luggageId && validatedData.luggageId.trim() !== ""
                        ? validatedData.luggageId
                        : null,
                notes: validatedData.notes,
                prefix: "B",
                createdAt: new Date(),
                updatedAt: new Date(),
            };

            const [newJob] = await db.insert(jobs).values(jobData).returning();

            if (!newJob) {
                throw new Error("Failed to insert job into database");
            }

            // Generate and update the prefix
            const prefix = generateJobPrefix(newJob.type as any, newJob.id);
            const [updatedJob] = await db
                .update(jobs)
                .set({ prefix })
                .where(eq(jobs.id, newJob.id))
                .returning();

            for (const journey of validatedData.journeys) {
                await createJobJourney(journey, newJob.id);
            }

            if (!updatedJob) {
                throw new Error("Failed to update job prefix");
            }

            return {
                success: true,
                job: updatedJob,
            };
        } catch (error) {

            // Handle validation errors specifically
            if (error instanceof z.ZodError) {
                const validationErrors = error.errors
                    .map((err) => `${err.path.join(".")}: ${err.message}`)
                    .join(", ");
                return {
                    success: false,
                    error: `Validation failed: ${validationErrors}`,
                };
            }

            // Handle other errors
            return {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "An unexpected error occurred while creating the job",
            };
        }
    });
}

export async function updateJob(
    jobId: number,
    data: CreateJobInput,
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_ACCESS", { operatorId, action: "update", jobId });

        try {
            // Validate the input data
            const validatedData = createJobSchema.parse(data);

            // First, verify the job exists and belongs to this operator
            const existingJob = await db
                .select({ id: jobs.id, operatorId: jobs.operatorId })
                .from(jobs)
                .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
                .limit(1);

            if (existingJob.length === 0) {
                throw new Error(
                    "Job not found or you don't have permission to update it",
                );
            }

            // Verify customer exists and belongs to operator
            const customer = await db
                .select({ id: customers.id })
                .from(customers)
                .where(
                    and(
                        eq(customers.id, validatedData.customerId),
                        eq(customers.operatorId, operatorId),
                        isNull(customers.deletedAt),
                    ),
                )
                .limit(1);

            if (customer.length === 0) {
                throw new Error(
                    "Customer not found or does not belong to your organization",
                );
            }

            // Update the main job record
            const jobUpdateData = {
                sourceId: validatedData.sourceId,
                customerId: validatedData.customerId,
                customerReference: validatedData.customerReference,
                vehicleClassId: validatedData.vehicleClassId,
                quoteStatus: validatedData.quoteStatus,
                bookingStatus: validatedData.bookingStatus,
                jobDate: validatedData.jobDate,
                type: validatedData.type,
                totalPrice: toCents(validatedData.totalPrice),
                journeyTypeId:
                    validatedData.journeyTypeId &&
                        validatedData.journeyTypeId.trim() !== ""
                        ? validatedData.journeyTypeId
                        : null,
                luggageId:
                    validatedData.luggageId && validatedData.luggageId.trim() !== ""
                        ? validatedData.luggageId
                        : null,
                notes: validatedData.notes,
                updatedAt: new Date(),
            };

            const [updatedJob] = await db
                .update(jobs)
                .set(jobUpdateData)
                .where(eq(jobs.id, jobId))
                .returning();

            if (!updatedJob) {
                throw new Error("Failed to update job");
            }

            // Get existing journey IDs for this job to track deletions
            const existingJourneys = await db
                .select({ id: journeys.id })
                .from(journeys)
                .where(eq(journeys.jobId, jobId));

            const existingJourneyIds = new Set(existingJourneys.map((j) => j.id));
            const newJourneyIds = new Set(
                validatedData.journeys.filter((j) => j.id).map((j) => j.id),
            );

            // Find journeys to delete (existing but not in new list)
            const journeysToDelete = Array.from(existingJourneyIds).filter(
                (id) => !newJourneyIds.has(id),
            );

            // Delete journeys that are no longer present
            if (journeysToDelete.length > 0) {
                // Get addresses associated with journeys to be deleted
                const addressesToCleanup = await db
                    .select({
                        collectionAddressId: journeys.collectionAddressId,
                        destinationAddressId: journeys.destinationAddressId,
                        returnCollectionAddressId: journeys.returnCollectionAddressId,
                        returnDestinationAddressId: journeys.returnDestinationAddressId,
                    })
                    .from(journeys)
                    .where(
                        and(
                            eq(journeys.jobId, jobId),
                            inArray(journeys.id, journeysToDelete),
                        ),
                    );

                // Collect all address IDs to delete
                const addressIdsToDelete = new Set<number>();
                addressesToCleanup.forEach((journey) => {
                    if (journey.collectionAddressId)
                        addressIdsToDelete.add(journey.collectionAddressId);
                    if (journey.destinationAddressId)
                        addressIdsToDelete.add(journey.destinationAddressId);
                    if (journey.returnCollectionAddressId)
                        addressIdsToDelete.add(journey.returnCollectionAddressId);
                    if (journey.returnDestinationAddressId)
                        addressIdsToDelete.add(journey.returnDestinationAddressId);
                });

                // Get via addresses for deleted journeys
                const viaAddresses = await db
                    .select({ addressId: vias.addressId })
                    .from(vias)
                    .where(inArray(vias.journeyId, journeysToDelete));

                viaAddresses.forEach((via) => {
                    if (via.addressId) addressIdsToDelete.add(via.addressId);
                });

                // Delete the journeys
                await db
                    .delete(journeys)
                    .where(
                        and(
                            eq(journeys.jobId, jobId),
                            inArray(journeys.id, journeysToDelete),
                        ),
                    );

                // Delete orphaned addresses
                if (addressIdsToDelete.size > 0) {
                    await db
                        .delete(addresses)
                        .where(inArray(addresses.id, Array.from(addressIdsToDelete)));
                }
            }

            // Process journeys: update existing ones (with ID) or create new ones (without ID)
            for (const journeyData of validatedData.journeys) {
                if (journeyData.id) {
                    // Update existing journey
                    await updateExistingJourney(journeyData.id, journeyData, jobId);
                } else {
                    // Create new journey
                    await createJobJourney(journeyData, jobId);
                }
            }

            return {
                success: true,
                job: updatedJob,
            };
        } catch (error) {

            // Handle validation errors specifically
            if (error instanceof z.ZodError) {
                const validationErrors = error.errors
                    .map((err) => `${err.path.join(".")}: ${err.message}`)
                    .join(", ");
                return {
                    success: false,
                    error: `Validation failed: ${validationErrors}`,
                };
            }

            // Handle other errors
            return {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "An unexpected error occurred while updating the job",
            };
        }
    });
}

// Helper function to update an existing address or create a new one
async function updateOrCreateAddress(
    addressData: AddressInput,
    existingAddressId?: number | null,
): Promise<number> {
    try {
        const validatedData = addressSchema.parse(addressData);

        // Use ID from input data if available, otherwise use provided existingAddressId
        const addressIdToUse = validatedData.id || existingAddressId;

        if (addressIdToUse) {
            // Update existing address
            const { id, ...addressDataWithoutId } = validatedData;
            const [updatedAddress] = await db
                .update(addresses)
                .set({
                    ...addressDataWithoutId,
                    updatedAt: new Date(),
                })
                .where(eq(addresses.id, addressIdToUse))
                .returning();

            if (updatedAddress) {
                return updatedAddress.id;
            }
        }

        // Create new address if no existing ID or update failed
        const [newAddress] = await db
            .insert(addresses)
            .values(validatedData as any)
            .returning();
        return newAddress?.id || 0;
    } catch (error) {
        throw error;
    }
}

// Helper function to delete orphaned addresses
async function deleteOrphanedAddresses(
    journeyId: number,
    newAddressIds: Set<number>,
): Promise<void> {
    try {
        // Get all addresses currently associated with this journey
        const journey = await db
            .select({
                collectionAddressId: journeys.collectionAddressId,
                destinationAddressId: journeys.destinationAddressId,
                returnCollectionAddressId: journeys.returnCollectionAddressId,
                returnDestinationAddressId: journeys.returnDestinationAddressId,
            })
            .from(journeys)
            .where(eq(journeys.id, journeyId))
            .limit(1);

        if (journey.length === 0) return;

        const currentAddressIds = new Set<number>();
        const journeyData = journey[0];

        if (!journeyData) return;

        if (journeyData.collectionAddressId)
            currentAddressIds.add(journeyData.collectionAddressId);
        if (journeyData.destinationAddressId)
            currentAddressIds.add(journeyData.destinationAddressId);
        if (journeyData.returnCollectionAddressId)
            currentAddressIds.add(journeyData.returnCollectionAddressId);
        if (journeyData.returnDestinationAddressId)
            currentAddressIds.add(journeyData.returnDestinationAddressId);

        // Get addresses used by vias for this journey
        const viaAddresses = await db
            .select({ addressId: vias.addressId })
            .from(vias)
            .where(eq(vias.journeyId, journeyId));

        viaAddresses.forEach((via) => {
            if (via.addressId) currentAddressIds.add(via.addressId);
        });

        // Find addresses that are no longer used
        const orphanedAddressIds = Array.from(currentAddressIds).filter(
            (id) => !newAddressIds.has(id),
        );

        // Delete orphaned addresses
        if (orphanedAddressIds.length > 0) {
            await db
                .delete(addresses)
                .where(inArray(addresses.id, orphanedAddressIds));
        }
    } catch (error) {
        throw error;
    }
}

// Helper function to update an existing journey
async function updateExistingJourney(
    journeyId: number,
    journeyData: JourneyInput,
    jobId: number,
): Promise<void> {
    try {
        // Get current journey data to access existing address IDs
        const currentJourney = await db
            .select({
                collectionAddressId: journeys.collectionAddressId,
                destinationAddressId: journeys.destinationAddressId,
                returnCollectionAddressId: journeys.returnCollectionAddressId,
                returnDestinationAddressId: journeys.returnDestinationAddressId,
            })
            .from(journeys)
            .where(eq(journeys.id, journeyId))
            .limit(1);

        if (currentJourney.length === 0) {
            throw new Error("Journey not found");
        }

        const currentJourneyData = currentJourney[0];

        if (!currentJourneyData) {
            throw new Error("Failed to retrieve current journey data");
        }

        // Track all new address IDs to avoid deleting addresses that are still in use
        const newAddressIds = new Set<number>();

        // Update collection and destination addresses using existing IDs if available
        const collectionAddressId = await updateOrCreateAddress(
            journeyData.collection,
            currentJourneyData.collectionAddressId,
        );
        const destinationAddressId = await updateOrCreateAddress(
            journeyData.destination,
            currentJourneyData.destinationAddressId,
        );

        newAddressIds.add(collectionAddressId);
        newAddressIds.add(destinationAddressId);

        // Handle return journey addresses
        let returnCollectionAddressId = null;
        let returnDestinationAddressId = null;

        if (journeyData.return) {
            returnCollectionAddressId = await updateOrCreateAddress(
                journeyData.returnCollection as AddressInput,
                currentJourneyData.returnCollectionAddressId,
            );
            returnDestinationAddressId = await updateOrCreateAddress(
                journeyData.returnDestination as AddressInput,
                currentJourneyData.returnDestinationAddressId,
            );

            if (returnCollectionAddressId)
                newAddressIds.add(returnCollectionAddressId);
            if (returnDestinationAddressId)
                newAddressIds.add(returnDestinationAddressId);
        }

        // Update the journey record
        const [updatedJourney] = await db
            .update(journeys)
            .set({
                flightNumber: journeyData.flightNumber || "",
                isFlightEnabled: journeyData.isFlightEnabled || false,
                isReturn: journeyData.return,
                name: journeyData.name || "",
                totalPrice: toCents(journeyData.totalPrice),
                collectionAddressId,
                destinationAddressId,
                returnCollectionAddressId,
                returnDestinationAddressId,
                updatedAt: new Date(),
            })
            .where(eq(journeys.id, journeyId))
            .returning();

        if (!updatedJourney) {
            throw new Error("Failed to update journey");
        }

        // Update movements for this journey
        if (journeyData.movements) {
            await updateJourneyMovements(journeyId, journeyData.movements);
        }

        // Update vias (stops) for this journey and track their addresses
        const viaAddressIds = await updateJourneyVias(
            journeyId,
            journeyData.stops || [],
            journeyData.returnStops || [],
            journeyData.return,
        );

        // Add via addresses to the set of addresses to keep
        viaAddressIds.forEach((id) => newAddressIds.add(id));

        // Clean up orphaned addresses
        await deleteOrphanedAddresses(journeyId, newAddressIds);
    } catch (error) {
        throw error;
    }
}

// Helper function to update movements for a journey (upsert style)
async function updateJourneyMovements(
    journeyId: number,
    newMovements: MovementInput[],
): Promise<void> {
    try {
        // Get existing movement IDs for this journey to validate ownership and track deletions
        const existingMovements = await db
            .select({ id: movements.id })
            .from(movements)
            .where(eq(movements.journeyId, journeyId));

        const existingMovementIds = new Set(existingMovements.map((m) => m.id));
        const newMovementIds = new Set(
            newMovements.filter((m) => m.id).map((m) => m.id),
        );

        // Find movements to delete (existing but not in new list)
        const movementsToDelete = Array.from(existingMovementIds).filter(
            (id) => !newMovementIds.has(id),
        );

        // Delete movements that are no longer present
        if (movementsToDelete.length > 0) {
            await db
                .delete(movements)
                .where(
                    and(
                        eq(movements.journeyId, journeyId),
                        inArray(movements.id, movementsToDelete),
                    ),
                );
        }

        // Process new movements
        for (const movementData of newMovements) {
            if (movementData.id) {
                // Validate that the movement belongs to this journey before updating
                if (!existingMovementIds.has(movementData.id)) {
                    throw new Error(
                        `Movement with ID ${movementData.id} does not belong to journey ${journeyId}`,
                    );
                }

                // Update existing movement
                await db
                    .update(movements)
                    .set({
                        vehicleTypeId: movementData.vehicleTypeId,
                        price: toCents(movementData.price),
                        vat: movementData.vat,
                        vatType: movementData.vatType,
                        totalPrice: toCents(movementData.totalPrice),
                        numberOfDrivers: movementData.numberOfDrivers,
                        updatedAt: new Date(),
                    })
                    .where(
                        and(
                            eq(movements.id, movementData.id),
                            eq(movements.journeyId, journeyId),
                        ),
                    );
            } else {
                // Create new movement
                await db.insert(movements).values({
                    journeyId: journeyId,
                    vehicleTypeId: movementData.vehicleTypeId,
                    price: toCents(movementData.price),
                    vat: movementData.vat,
                    vatType: movementData.vatType,
                    totalPrice: toCents(movementData.totalPrice),
                    numberOfDrivers: movementData.numberOfDrivers,
                    createdAt: new Date(),
                    updatedAt: new Date(),
                });
            }
        }
    } catch (error) {
        throw error;
    }
}

// Helper function to update vias (stops) for a journey - recreate approach since vias are usually simple
async function updateJourneyVias(
    journeyId: number,
    stops: AddressInput[],
    returnStops: AddressInput[],
    isReturn: boolean,
): Promise<number[]> {
    try {
        // For vias, we'll use the recreate approach since they're usually simple and don't have complex relationships
        // Delete existing vias for this journey
        await db.delete(vias).where(eq(vias.journeyId, journeyId));

        // Insert new stops
        const newViaAddressIds = new Set<number>();
        if (stops.length > 0) {
            for (const stop of stops) {
                const addressId = await updateOrCreateAddress(stop, stop.id);
                const via = {
                    journeyId: journeyId,
                    addressId: addressId,
                    type: "pickup" as ViaType,
                };
                await db.insert(vias).values(via);
                newViaAddressIds.add(addressId);
            }
        }

        // Insert return stops if this is a return journey
        if (isReturn && returnStops.length > 0) {
            for (const stop of returnStops) {
                const addressId = await updateOrCreateAddress(stop, stop.id);
                const via = {
                    journeyId: journeyId,
                    addressId: addressId,
                    type: "drop_off" as ViaType,
                };
                await db.insert(vias).values(via);
                newViaAddressIds.add(addressId);
            }
        }
        return Array.from(newViaAddressIds);
    } catch (error) {
        throw error;
    }
}

export async function convertQuoteToBooking(jobId: number, bookingStatus: BookingStatus): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_ACCESS", {
            operatorId,
            action: "convertQuoteToBooking",
            jobId,
        });

        try {
            // First, get the job to check customer business details
            const jobData = await db
                .select({
                    id: jobs.id,
                    customerId: jobs.customerId
                })
                .from(jobs)
                .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
                .limit(1);

            if (!jobData[0]) {
                throw new Error("Job not found or you don't have permission to access it");
            }

            // Get customer details to check if they have a business
            const customerData = await db
                .select({
                    id: customers.id,
                    businessId: customers.businessId
                })
                .from(customers)
                .where(eq(customers.id, jobData[0].customerId))
                .limit(1);

            // Determine the correct booking status based on customer type
            let finalBookingStatus: BookingStatus = bookingStatus || 'New';

            if (customerData[0]?.businessId) {
                // Get business details to check credit and group invoice settings
                const businessData = await db
                    .select({
                        paymentTerms: businesses.paymentTerms,
                        groupedInvoice: businesses.groupedInvoice
                    })
                    .from(businesses)
                    .where(eq(businesses.id, customerData[0].businessId))
                    .limit(1);

                const isCreditCustomer = businessData[0]?.paymentTerms === true;
                const hasGroupedInvoice = businessData[0]?.groupedInvoice === true;

                // Debug logging for conversion logic
                console.log(`🔍 convertQuoteToBooking Debug:`, {
                    jobId,
                    customerId: jobData[0].customerId,
                    businessId: customerData[0]?.businessId,
                    isCreditCustomer,
                    hasGroupedInvoice,
                    requestedStatus: bookingStatus,
                    businessData: businessData[0]
                });

                // For credit + group invoice customers: Confirm immediately (no invoice required)
                // For all other customers: Start as "New" and require invoice before confirmation
                if (isCreditCustomer && hasGroupedInvoice) {
                    finalBookingStatus = "Confirmed";
                    console.log(`🎯 Auto-confirming booking for credit + group invoice customer`);
                } else {
                    console.log(`📋 Standard booking flow - not auto-confirming:`, {
                        isCreditCustomer,
                        hasGroupedInvoice,
                        reason: !isCreditCustomer ? 'not credit customer' : 'no grouped invoice'
                    });
                }
            }

            const [updatedJob] = await db
                .update(jobs)
                .set({
                    type: "Booking" as const,
                    quoteStatus: "New" as const,
                    bookingStatus: finalBookingStatus,
                    prefix: generateJobPrefix("Booking", jobId),
                    updatedAt: new Date(),
                })
                .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
                .returning();

            if (!updatedJob) {
                throw new Error(
                    "Job not found or you don't have permission to update it",
                );
            }

            // TODO: Send immediate email for grouped invoice customers (confirmed without invoice)
            // For now, grouped invoice customers will get confirmed status but emails will be handled later

            // NOTE: For non-grouped invoice customers, email notifications are sent after invoice creation
            // to ensure proper invoice-first workflow as per business requirements

            return {
                success: true,
                job: updatedJob,
            };
        } catch (error) {
            return {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "An unexpected error occurred while converting the quote to a booking",
            };
        }
    });
}

export async function updateJobStatus(
    jobId: number | string,
    quoteStatus?: string,
    bookingStatus?: string,
): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_ACCESS", {
            operatorId,
            action: "updateStatus",
            jobId,
        });

        try {
            // Convert jobId to number if it's a string
            const numericJobId =
                typeof jobId === "string" ? parseInt(jobId, 10) : jobId;

            if (isNaN(numericJobId)) {
                throw new Error("Invalid job ID");
            }

            const updateData: any = {
                updatedAt: new Date(),
            };

            if (quoteStatus) {
                updateData.quoteStatus = quoteStatus;
            }

            if (bookingStatus) {
                updateData.bookingStatus = bookingStatus;
            }

            const [updatedJob] = await db
                .update(jobs)
                .set(updateData)
                .where(and(eq(jobs.id, numericJobId), eq(jobs.operatorId, operatorId)))
                .returning();

            if (!updatedJob) {
                throw new Error(
                    "Job not found or you don't have permission to update it",
                );
            }

            return {
                success: true,
                job: updatedJob,
            };
        } catch (error) {
            return {
                success: false,
                error:
                    error instanceof Error
                        ? error.message
                        : "An unexpected error occurred while updating the job status",
            };
        }
    });
}

type JobWithCustomer = Job & {
    customer?: {
        id: string;
        firstName: string;
        lastName: string | null;
        email: string | null;
        phone: string | null;
    };
};
interface PaginatedJobsResult {
    data: {
        jobs: Job[];
        meta: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNextPage: boolean;
            hasPreviousPage: boolean;
            counts?: {
                New: number;
                Open: number;
                Declined: number;
                Provisional?: number;
                Confirmed?: number;
                Cancelled?: number;
                [key: string]: number | undefined;
            };
        };
    };
}

interface GetJobsResult {
    success: boolean;
    data?: PaginatedJobsResult["data"];
    error?: string;
}

type GetJobsParams = z.infer<typeof getJobsSchema>;

const buildConditions = (operatorId: string, params: GetJobsParams): SQL[] => {
    const conditions: SQL[] = [eq(jobs.operatorId, operatorId)];

    if (params.type) conditions.push(eq(jobs.type, params.type));
    if (params.quoteStatus)
        conditions.push(eq(jobs.quoteStatus, params.quoteStatus));
    if (params.bookingStatus)
        conditions.push(eq(jobs.bookingStatus, params.bookingStatus));
    if (params.customerId)
        conditions.push(eq(jobs.customerId, params.customerId));

    if (params.search) {
        const searchTerm = `%${params.search}%`;
        const customerNameSearch = sql`concat(${customers.firstName}, ' ', ${customers.lastName})`;
        conditions.push(
            or(
                ilike(jobs.prefix, searchTerm),
                ilike(jobs.customerReference, searchTerm),
                ilike(customers.firstName, searchTerm),
                ilike(customers.lastName, searchTerm),
                ilike(customerNameSearch, searchTerm),
                ilike(customers.email, searchTerm),
                ilike(customers.phone, searchTerm),
            )!,
        );
    }

    if (params.jobDate) {
        const startOfDay = new Date(params.jobDate);
        startOfDay.setUTCHours(0, 0, 0, 0);

        const endOfDay = new Date(params.jobDate);
        endOfDay.setUTCHours(23, 59, 59, 999);

        const dateCondition = and(
            gte(jobs.jobDate, startOfDay),
            lte(jobs.jobDate, endOfDay)
        );
        if (dateCondition) {
            conditions.push(dateCondition);
        }
    }

    return conditions;
};

export async function getJobs(
    params: Partial<GetJobsParams> = {},
): Promise<GetJobsResult> {
    const result = await withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_ACCESS", { operatorId, action: "list", params });

        try {
            const validatedParams = getJobsSchema.parse(params);
            const {
                page = 1,
                limit = 10,
                sortBy = "createdAt",
                sortOrder = "desc",
            } = validatedParams;
            const sortColumn = sortBy || "createdAt";
            const offset = (page - 1) * limit;

            const conditions = buildConditions(operatorId, validatedParams);


            const statusConditions = [eq(jobs.operatorId, operatorId)];
            if (validatedParams.type) {
                statusConditions.push(eq(jobs.type, validatedParams.type));
            }

            const statusCountConditions = [eq(jobs.operatorId, operatorId)];


            if (validatedParams.search || validatedParams.jobDate) {
                if (validatedParams.search) {
                    const searchTerm = `%${validatedParams.search}%`;
                    const customerNameSearch = sql`concat(${customers.firstName}, ' ', ${customers.lastName})`;
                    statusCountConditions.push(
                        or(
                            ilike(jobs.prefix, searchTerm),
                            ilike(jobs.customerReference, searchTerm),
                            ilike(customers.firstName, searchTerm),
                            ilike(customers.lastName, searchTerm),
                            ilike(customerNameSearch, searchTerm),
                            ilike(customers.email, searchTerm),
                            ilike(customers.phone, searchTerm),
                        )!,
                    );
                }

                if (validatedParams.jobDate) {
                    const startOfDay = new Date(validatedParams.jobDate);
                    startOfDay.setUTCHours(0, 0, 0, 0);

                    const endOfDay = new Date(validatedParams.jobDate);
                    endOfDay.setUTCHours(23, 59, 59, 999);

                    statusCountConditions.push(
                        and(
                            gte(jobs.jobDate, startOfDay),
                            lte(jobs.jobDate, endOfDay)
                        )
                    );
                }
            }

            if (validatedParams.type) {
                statusCountConditions.push(eq(jobs.type, validatedParams.type));
            }

            const statusCounts = await db
                .select({
                    type: jobs.type,
                    status: sql`
            CASE 
                WHEN ${jobs.type} = 'Quote' THEN ${jobs.quoteStatus} 
                WHEN ${jobs.type} = 'Booking' THEN ${jobs.bookingStatus} 
                ELSE NULL 
            END
        `.mapWith(String),
                    count: count(),
                })
                .from(jobs)
                .leftJoin(customers, eq(jobs.customerId, customers.id))
                .where(and(...statusCountConditions))
                .groupBy(
                    jobs.type,
                    sql`
            CASE 
                WHEN ${jobs.type} = 'Quote' THEN ${jobs.quoteStatus} 
                WHEN ${jobs.type} = 'Booking' THEN ${jobs.bookingStatus} 
                ELSE NULL 
            END
        `,
                );

            const counts = {
                New: 0,
                Open: 0,
                Declined: 0,
                Provisional: 0,
                Confirmed: 0,
                Cancelled: 0,
            };

            statusCounts.forEach((row) => {
                if (row.status && row.status in counts) {
                    counts[row.status as keyof typeof counts] += row.count;
                }
            });

            const jobsData = await db
                .select({
                    job: {
                        id: jobs.id,
                        operatorId: jobs.operatorId,
                        sourceId: jobs.sourceId,
                        journeyTypeId: jobs.journeyTypeId,
                        luggageId: jobs.luggageId,
                        customerId: jobs.customerId,
                        customerReference: jobs.customerReference,
                        vehicleClassId: jobs.vehicleClassId,
                        quoteStatus: jobs.quoteStatus,
                        bookingStatus: jobs.bookingStatus,
                        jobDate: jobs.jobDate,
                        type: jobs.type,
                        totalPrice: jobs.totalPrice,
                        notes: jobs.notes,
                        prefix: jobs.prefix,
                        statusUpdatedAt: jobs.statusUpdatedAt,
                        cancelledBy: jobs.cancelledBy,
                        cancellationReason: jobs.cancellationReason,
                        createdAt: jobs.createdAt,
                        updatedAt: jobs.updatedAt,
                    },
                    customer: {
                        id: customers.id,
                        firstName: customers.firstName,
                        lastName: customers.lastName,
                        email: customers.email,
                        phone: customers.phone,
                    },
                })
                .from(jobs)
                .leftJoin(customers, eq(jobs.customerId, customers.id))
                .where(and(...conditions))
                .orderBy(sortOrder === "desc" ? desc(jobs.createdAt) : asc(jobs.createdAt))
                .limit(limit)
                .offset(offset);

            // Get total count
            const totalResult = await db
                .select({ count: count() })
                .from(jobs)
                .leftJoin(customers, eq(jobs.customerId, customers.id))
                .where(and(...conditions));

            const total = totalResult[0]?.count || 0;
            const totalPages = Math.ceil(total / limit);

            return {
                success: true,
                data: {
                    jobs: jobsData.map((row) => ({
                        ...row.job,
                        sourceId: row.job.sourceId || undefined,
                        customerReference: row.job.customerReference || undefined,
                        vehicleClassId: row.job.vehicleClassId || undefined,
                        notes: row.job.notes || undefined,
                        cancelledBy: row.job.cancelledBy || undefined,
                        cancellationReason: row.job.cancellationReason || undefined,
                        totalPrice: fromCents(Number(row.job.totalPrice) || 0),
                        jobDate: row.job.jobDate.getTime(),
                        statusUpdatedAt: row.job.statusUpdatedAt
                            ? row.job.statusUpdatedAt.getTime()
                            : undefined,
                        customer: row.customer
                            ? {
                                ...row.customer,
                                lastName: row.customer.lastName || undefined,
                                email: row.customer.email || undefined,
                                phone: row.customer.phone || undefined,
                            }
                            : undefined,
                    })),
                    meta: {
                        page,
                        limit,
                        total,
                        totalPages,
                        hasNextPage: page < totalPages,
                        hasPreviousPage: page > 1,
                        counts,
                    },
                },
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "Unknown error",
            };
        }
    });

    return result || { success: false, error: "Authentication failed" };
}

// Add this new function for getting a single job by ID
export async function getJobById(jobId: number) {
    return (
        withFailSafeObject(async (operatorId) => {
            logSecurityEvent("JOB_ACCESS", { operatorId, action: "get", jobId });

            try {
                // Get the main job data with customer info
                const jobResult = await db
                    .select({
                        job: jobs,
                        customer: {
                            id: customers.id,
                            firstName: customers.firstName,
                            lastName: customers.lastName,
                            email: customers.email,
                            phone: customers.phone,
                            businessId: customers.businessId,
                        },
                    })
                    .from(jobs)
                    .leftJoin(customers, eq(jobs.customerId, customers.id))
                    .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
                    .limit(1);

                if (jobResult.length === 0) {
                    throw new Error("Job not found or access denied");
                }

                const job = jobResult[0];

                if (!job) {
                    throw new Error("Job not found or access denied");
                }

                // Get all journeys for this job
                const journeysResult = await db
                    .select()
                    .from(journeys)
                    .where(eq(journeys.jobId, jobId));

                // Get all addresses for these journeys
                const addressIds = new Set<number>();
                journeysResult.forEach((journey) => {
                    if (journey.collectionAddressId)
                        addressIds.add(journey.collectionAddressId);
                    if (journey.destinationAddressId)
                        addressIds.add(journey.destinationAddressId);
                    if (journey.returnCollectionAddressId)
                        addressIds.add(journey.returnCollectionAddressId);
                    if (journey.returnDestinationAddressId)
                        addressIds.add(journey.returnDestinationAddressId);
                });

                // Only query addresses if we have address IDs
                const addressesResult =
                    addressIds.size > 0
                        ? await db
                            .select()
                            .from(addresses)
                            .where(inArray(addresses.id, Array.from(addressIds)))
                        : [];

                const addressesMap = new Map(
                    addressesResult.map((addr) => [addr.id, addr]),
                );

                // Get all movements for these journeys
                const journeyIds = journeysResult.map((j) => j.id);
                const movementsResult =
                    journeyIds.length > 0
                        ? await db
                            .select()
                            .from(movements)
                            .where(inArray(movements.journeyId, journeyIds))
                        : [];

                // Get all vias (stops) for these journeys
                const viasResult =
                    journeyIds.length > 0
                        ? await db
                            .select({
                                via: vias,
                                address: addresses,
                            })
                            .from(vias)
                            .leftJoin(addresses, eq(vias.addressId, addresses.id))
                            .where(inArray(vias.journeyId, journeyIds))
                        : [];

                //  Get all driver assignments for movements with full driver data
                const movementIds = movementsResult.map(m => m.id);
                const driverMovementsResult = movementIds.length > 0 ? await db
                    .select({
                        movementId: driverMovements.movementId,
                        driverId: driverMovements.driverId,
                        driver: drivers
                    })
                    .from(driverMovements)
                    .leftJoin(drivers, eq(drivers.id, driverMovements.driverId))
                    .where(inArray(driverMovements.movementId, movementIds)) : [];

                // Get all vehicle data for movements
                const vehicleIds = movementsResult
                    .map(m => m.vehicleId)
                    .filter((id): id is string => id !== null && id !== undefined);
                const vehiclesResult = vehicleIds.length > 0 ? await db
                    .select({
                        vehicle: vehicles,
                        vehicleClass: vehicleClasses
                    })
                    .from(vehicles)
                    .leftJoin(vehicleClasses, eq(vehicleClasses.id, vehicles.class))
                    .where(inArray(vehicles.id, vehicleIds)) : [];

                // Create maps for movement assignments
                const movementDriverMap = new Map<number, any[]>();
                const vehicleMap = new Map<string, any>();

                // Group drivers by movement ID
                driverMovementsResult.forEach(dm => {
                    if (!movementDriverMap.has(dm.movementId)) {
                        movementDriverMap.set(dm.movementId, []);
                    }
                    if (dm.driver) {
                        movementDriverMap.get(dm.movementId)!.push(dm.driver);
                    }
                });

                // Map vehicles by ID
                vehiclesResult.forEach(v => {
                    if (v.vehicle) {
                        vehicleMap.set(v.vehicle.id, {
                            ...v.vehicle,
                            className: v.vehicleClass?.name || undefined
                        });
                    }
                });
                // Transform the data to match frontend expectations
                const transformedJourneys = journeysResult.map((journey) => {
                    const journeyMovements = movementsResult.filter(
                        (m) => m.journeyId === journey.id,
                    );
                    const journeyVias = viasResult.filter(
                        (v) => v.via.journeyId === journey.id,
                    );

                    // Transform addresses
                    const transformAddress = (
                        addressId: number | null,
                        position: string,
                    ) => {
                        if (!addressId) return null;
                        const addr = addressesMap.get(addressId);
                        if (!addr) return null;

                        return {
                            id: addressId,
                            feedName: position,
                            icon: "",
                            name: addr.name || "",
                            firstLineAddress: addr.firstLineAddress || addr.name || "",
                            arrivalDate: addr.arrivalDate,
                            departureDate: addr.departureDate,
                            country: addr.country || "",
                            secondLineAddress: addr.secondLineAddress || "",
                            county: addr.county || "",
                            postCode: addr.postCode || "",
                            latitude: addr.latitude || "0",
                            longitude: addr.longitude || "0",
                            passengers: addr.passengers || 0,
                        };
                    };

                    // Transform movements - include ID for updates and full driver/vehicle data
                    const transformedMovements = journeyMovements.map((movement) => ({
                        id: movement.id, // Include ID for upsert functionality
                        vehicleTypeId: movement.vehicleTypeId || "",
                        vehicleId: movement.vehicleId || "",
                        driverId: movementDriverMap.get(movement.id)?.[0]?.id || "",
                        driver: movementDriverMap.get(movement.id) || [],
                        vehicle: movement.vehicleId ? [vehicleMap.get(movement.vehicleId)].filter(Boolean) : [],
                        price: fromCents(Number(movement.price) || 0),
                        vat: movement.vat || "no", // keep as string
                        vatType: movement.vatType || "",
                        totalPrice: fromCents(Number(movement.totalPrice) || 0),
                        numberOfDrivers: movement.numberOfDrivers || 1,
                        totalVatPrice: (() => {
                            // Only calculate VAT for numeric values (20 or 5)
                            if (movement.vat === "20" || movement.vat === "5") {
                                const price = Number(movement.price) || 0;
                                const vatPercentage = parseFloat(movement.vat);
                                return calculateVAT(price, vatPercentage);
                            }
                            return 0;
                        })(),
                        status: movement.status || "Unassigned",
                    }));

                    // Transform stops
                    const stops = journeyVias
                        .filter((v) => v.via.type === "pickup")
                        .map((v, index) => {
                            const addr = v.address;
                            if (!addr) return null;
                            return {
                                id: addr.id,
                                feedName: `Stop ${index + 1}`,
                                icon: "",
                                name: addr.name || "",
                                firstLineAddress: addr.firstLineAddress || addr.name || "",
                                arrivalDate: addr.arrivalDate,
                                departureDate: addr.departureDate,
                                country: addr.country || "",
                                secondLineAddress: addr.secondLineAddress || "",
                                county: addr.county || "",
                                postCode: addr.postCode || "",
                                latitude: addr.latitude || "0",
                                longitude: addr.longitude || "0",
                                passengers: addr.passengers || 0,
                            };
                        })
                        .filter(Boolean);

                    const returnStops = journeyVias
                        .filter((v) => v.via.type === "drop_off")
                        .map((v, index) => {
                            const addr = v.address;
                            if (!addr) return null;
                            return {
                                id: addr.id,
                                feedName: `Return Stop ${index + 1}`,
                                icon: "",
                                name: addr.name || "",
                                firstLineAddress: addr.firstLineAddress || addr.name || "",
                                arrivalDate: addr.arrivalDate,
                                departureDate: addr.departureDate,
                                country: addr.country || "",
                                secondLineAddress: addr.secondLineAddress || "",
                                county: addr.county || "",
                                postCode: addr.postCode || "",
                                latitude: addr.latitude || "0",
                                longitude: addr.longitude || "0",
                                passengers: addr.passengers || 0,
                            };
                        })
                        .filter(Boolean);

                    return {
                        id: journey.id, // Include ID for upsert functionality
                        return: journey.isReturn || false,
                        distance: "",
                        time: "",
                        name: journey.name || "",
                        flightNumber: journey.flightNumber || "",
                        totalPrice: fromCents(Number(journey.totalPrice) || 0),
                        isFlightEnabled: journey.isFlightEnabled || false,
                        collection: transformAddress(
                            journey.collectionAddressId,
                            "Collection",
                        ),
                        destination: transformAddress(
                            journey.destinationAddressId,
                            "Destination",
                        ),
                        stops,
                        returnCollection: transformAddress(
                            journey.returnCollectionAddressId,
                            "Return Collection",
                        ),
                        returnDestination: transformAddress(
                            journey.returnDestinationAddressId,
                            "Return Destination",
                        ),
                        returnStops,
                        movements: transformedMovements,
                    };
                });

                // Transform the complete job data
                const transformedJob = {
                    id: job.job.id,
                    customerId: job.job.customerId,
                    sourceId: job.job.sourceId || "",
                    customerReference: job.job.customerReference || "",
                    quoteStatus: job.job.quoteStatus,
                    bookingStatus: job.job.bookingStatus,
                    jobDate: job.job.jobDate,
                    type: job.job.type,
                    totalPrice: fromCents(Number(job.job.totalPrice) || 0),
                    vehicleClassId: job.job.vehicleClassId || "",
                    journeyTypeId: job.job.journeyTypeId || "",
                    luggageId: job.job.luggageId || "",
                    notes: job.job.notes || "",
                    quoteDeclineReason: job.job.quoteDeclineReason || "",
                    bookingDeclineReason: job.job.bookingDeclineReason || "",
                    prefix: job.job.prefix,
                    statusUpdatedAt: job.job.statusUpdatedAt,
                    cancelledBy: job.job.cancelledBy,
                    cancellationReason: job.job.cancellationReason,
                    createdAt: job.job.createdAt,
                    updatedAt: job.job.updatedAt,
                    customer: job.customer,
                    journeys: transformedJourneys,
                };

                return {
                    success: true,
                    data: transformedJob,
                };
            } catch (error) {
                return {
                    success: false,
                    error: error instanceof Error ? error.message : "Unknown error",
                };
            }
        }) || { success: false, error: "Authentication failed" }
    );
}

export async function getPublicJobById(operator_Id: string, jobId: number) {
    if (operator_Id) {
        logSecurityEvent("JOB_ACCESS", {
            operator_Id,
            action: "updateStatus",
            jobId,
        });
    }

    try {
        // Get the main job data with customer info
        const jobResult = await db
            .select({
                job: jobs,
                customer: {
                    id: customers.id,
                    firstName: customers.firstName,
                    lastName: customers.lastName,
                    email: customers.email,
                    phone: customers.phone,
                    businessId: customers.businessId,
                },
            })
            .from(jobs)
            .leftJoin(customers, eq(jobs.customerId, customers.id))
            .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operator_Id)))
            .limit(1);

        if (jobResult.length === 0) {
            throw new Error("Job not found or access denied");
        }

        const job = jobResult[0];

        if (!job) {
            throw new Error("Job not found or access denied");
        }
        // Get all journeys for this job
        const journeysResult = await db
            .select()
            .from(journeys)
            .where(eq(journeys.jobId, jobId));

        // Get all addresses for these journeys
        const addressIds = new Set<number>();
        journeysResult.forEach((journey) => {
            if (journey.collectionAddressId)
                addressIds.add(journey.collectionAddressId);
            if (journey.destinationAddressId)
                addressIds.add(journey.destinationAddressId);
            if (journey.returnCollectionAddressId)
                addressIds.add(journey.returnCollectionAddressId);
            if (journey.returnDestinationAddressId)
                addressIds.add(journey.returnDestinationAddressId);
        });

        // Only query addresses if we have address IDs
        const addressesResult =
            addressIds.size > 0
                ? await db
                    .select()
                    .from(addresses)
                    .where(inArray(addresses.id, Array.from(addressIds)))
                : [];

        const addressesMap = new Map(
            addressesResult.map((addr) => [addr.id, addr]),
        );

        // Get all movements for these journeys
        const journeyIds = journeysResult.map((j) => j.id);
        const movementsResult =
            journeyIds.length > 0
                ? await db
                    .select()
                    .from(movements)
                    .where(inArray(movements.journeyId, journeyIds))
                : [];

        // Get all vias (stops) for these journeys
        const viasResult =
            journeyIds.length > 0
                ? await db
                    .select({
                        via: vias,
                        address: addresses,
                    })
                    .from(vias)
                    .leftJoin(addresses, eq(vias.addressId, addresses.id))
                    .where(inArray(vias.journeyId, journeyIds))
                : [];
        //  Get all driver assignments for movements
        const movementIds = movementsResult.map(m => m.id);
        const driverMovementsResult = movementIds.length > 0 ? await db
            .select()
            .from(driverMovements)
            .where(inArray(driverMovements.movementId, movementIds)) : [];

        // Create a map for movementId → driverId (assumes one driver per movement)
        const movementDriverMap = new Map<number, string>();
        driverMovementsResult.forEach(dm => {
            movementDriverMap.set(dm.movementId, dm.driverId);
        });
        // Transform the data to match frontend expectations
        const transformedJourneys = journeysResult.map((journey) => {
            const journeyMovements = movementsResult.filter(
                (m) => m.journeyId === journey.id,
            );
            const journeyVias = viasResult.filter(
                (v) => v.via.journeyId === journey.id,
            );

            // Transform addresses
            const transformAddress = (addressId: number | null, position: string) => {
                if (!addressId) return null;
                const addr = addressesMap.get(addressId);
                if (!addr) return null;

                return {
                    id: addressId,
                    feedName: position,
                    icon: "",
                    name: addr.name || "",
                    firstLineAddress: addr.firstLineAddress || addr.name || "",
                    arrivalDate: addr.arrivalDate,
                    departureDate: addr.departureDate,
                    country: addr.country || "",
                    secondLineAddress: addr.secondLineAddress || "",
                    county: addr.county || "",
                    postCode: addr.postCode || "",
                    latitude: addr.latitude || "0",
                    longitude: addr.longitude || "0",
                    passengers: addr.passengers || 0,
                };
            };

            // Transform movements - include ID for updates
            const transformedMovements = journeyMovements.map((movement) => ({
                id: movement.id, // Include ID for upsert functionality
                vehicleTypeId: movement.vehicleTypeId || "",
                vehicleId: movement.vehicleId || "",
                driverId: movementDriverMap.get(movement.id) || "",
                price: fromCents(Number(movement.price) || 0),
                vat: movement.vat || "no", // keep as string
                vatType: movement.vatType || "",
                totalPrice: fromCents(Number(movement.totalPrice) || 0),
                numberOfDrivers: movement.numberOfDrivers || 1,
                totalVatPrice: (() => {
                    // Only calculate VAT for numeric values (20 or 5)
                    if (movement.vat === "20" || movement.vat === "5") {
                        const price = Number(movement.price) || 0;
                        const vatPercentage = parseFloat(movement.vat);
                        return calculateVAT(price, vatPercentage);
                    }
                    return 0;
                })(),
                status: movement.status || "Unassigned",
            }));

            // Transform stops
            const stops = journeyVias
                .filter((v) => v.via.type === "pickup")
                .map((v, index) => {
                    const addr = v.address;
                    if (!addr) return null;
                    return {
                        id: addr.id,
                        feedName: `Stop ${index + 1}`,
                        icon: "",
                        name: addr.name || "",
                        firstLineAddress: addr.firstLineAddress || addr.name || "",
                        arrivalDate: addr.arrivalDate,
                        departureDate: addr.departureDate,
                        country: addr.country || "",
                        secondLineAddress: addr.secondLineAddress || "",
                        county: addr.county || "",
                        postCode: addr.postCode || "",
                        latitude: addr.latitude || "0",
                        longitude: addr.longitude || "0",
                        passengers: addr.passengers || 0,
                    };
                })
                .filter(Boolean);

            const returnStops = journeyVias
                .filter((v) => v.via.type === "drop_off")
                .map((v, index) => {
                    const addr = v.address;
                    if (!addr) return null;
                    return {
                        id: addr.id,
                        feedName: `Return Stop ${index + 1}`,
                        icon: "",
                        name: addr.name || "",
                        firstLineAddress: addr.firstLineAddress || addr.name || "",
                        arrivalDate: addr.arrivalDate,
                        departureDate: addr.departureDate,
                        country: addr.country || "",
                        secondLineAddress: addr.secondLineAddress || "",
                        county: addr.county || "",
                        postCode: addr.postCode || "",
                        latitude: addr.latitude || "0",
                        longitude: addr.longitude || "0",
                        passengers: addr.passengers || 0,
                    };
                })
                .filter(Boolean);


            return {
                id: journey.id, // Include ID for upsert functionality
                return: journey.isReturn || false,
                distance: "",
                time: "",
                name: journey.name || "",
                flightNumber: journey.flightNumber || "",
                totalPrice: fromCents(Number(journey.totalPrice) || 0),
                isFlightEnabled: journey.isFlightEnabled || false,
                collection: transformAddress(journey.collectionAddressId, "Collection"),
                destination: transformAddress(
                    journey.destinationAddressId,
                    "Destination",
                ),
                stops,
                returnCollection: transformAddress(
                    journey.returnCollectionAddressId,
                    "Return Collection",
                ),
                returnDestination: transformAddress(
                    journey.returnDestinationAddressId,
                    "Return Destination",
                ),
                returnStops,
                movements: transformedMovements,
            };
        });

        // Transform the complete job data
        const transformedJob = {
            id: job.job.id,
            customerId: job.job.customerId,
            sourceId: job.job.sourceId || "",
            customerReference: job.job.customerReference || "",
            quoteStatus: job.job.quoteStatus,
            bookingStatus: job.job.bookingStatus,
            jobDate: job.job.jobDate,
            type: job.job.type,
            totalPrice: fromCents(Number(job.job.totalPrice) || 0),
            vehicleClassId: job.job.vehicleClassId || "",
            journeyTypeId: job.job.journeyTypeId || "",
            luggageId: job.job.luggageId || "",
            notes: job.job.notes || "",
            prefix: job.job.prefix,
            quoteDeclineReason: job.job.quoteDeclineReason || "",
            bookingDeclineReason: job.job.bookingDeclineReason || "",
            statusUpdatedAt: job.job.statusUpdatedAt,
            cancelledBy: job.job.cancelledBy,
            cancellationReason: job.job.cancellationReason,
            createdAt: job.job.createdAt,
            updatedAt: job.job.updatedAt,
            customer: job.customer,
            journeys: transformedJourneys,
        };

        return {
            success: true,
            data: transformedJob,
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

export async function updateJobStatusPublic(
    operator_Id: string,
    jobId: number | string,
    quoteStatus?: string,
    bookingStatus?: string,
    type?: "Booking" | 'Quote',
    isCustomerAction: boolean = false // ✅ NEW: Distinguish customer vs operator actions
): Promise<any> {
    if (operator_Id) {
        logSecurityEvent("JOB_ACCESS", {
            operator_Id,
            action: "updateStatus",
            jobId,
        });
    }

    try {
        const numericJobId =
            typeof jobId === "string" ? parseInt(jobId, 10) : jobId;

        if (isNaN(numericJobId)) {
            throw new Error("Invalid job ID");
        }

        const updateData: any = {
            updatedAt: new Date(),
        };

        if (quoteStatus) {
            updateData.quoteStatus = quoteStatus;
        }

        if (bookingStatus) {
            updateData.bookingStatus = bookingStatus;
        }


        if (type) {
            updateData.type = type
            updateData.prefix = generateJobPrefix(type, Number(jobId))
        }

        const [updatedJob] = await db
            .update(jobs)
            .set(updateData)
            .where(and(eq(jobs.id, numericJobId), eq(jobs.operatorId, operator_Id)))
            .returning();

        if (!updatedJob) {
            throw new Error(
                "Job not found or you don't have permission to update it",
            );
        }

        // Send email notifications for quote acceptance/decline
        // ✅ Only send customer notification emails when customer performs the action
        if (quoteStatus && isCustomerAction) {
            try {
                // Use getJobById to get complete job data with accurate pricing
                const jobDetails = await getJobById(numericJobId);

                if (jobDetails && jobDetails.success && jobDetails.data) {
                    const job = jobDetails.data;
                    const customerName = job.customer
                        ? `${job.customer.firstName} ${job.customer.lastName}`.trim()
                        : 'Customer';

                    // Use the totalPrice from the complete job data
                    const totalPrice = job.totalPrice;
                    const jobUrl = `${getBaseUrl()}/tms/jobs/quotes/${job.id}`;

                    // Debug logging to help diagnose currency issues
                    console.log(`💷 Currency Debug:`, {
                        jobId: numericJobId,
                        jobReference: job.prefix,
                        totalPrice: totalPrice,
                        isCustomerAction,
                        action: isCustomerAction ? 'CUSTOMER_ACTION' : 'OPERATOR_ACTION'
                    });

                    if (quoteStatus === "Open" && type === "Booking" && isCustomerAction) {
                        // Quote accepted by CUSTOMER - converted to booking - send notification to sales
                        await sendQuoteAcceptanceNotification({
                            operatorId: operator_Id,
                            jobId: numericJobId,
                            customerName,
                            jobReference: job.prefix || `Q${job.id}`,
                            totalPrice,
                            currency: '£', // TODO: Get from operator settings
                            jobDate: job.jobDate,
                            jobUrl
                        });
                    } else if (quoteStatus === "Declined") {
                        // Quote declined - need to get decline reason from a separate call
                        // For now, send with generic decline reason
                        await sendQuoteDeclineNotification({
                            operatorId: operator_Id,
                            jobId: numericJobId,
                            customerName,
                            jobReference: job.prefix || `Q${job.id}`,
                            declineReason: 'Customer declined', // This will be updated by the separate decline reason call
                            totalPrice,
                            currency: '£', // TODO: Get from operator settings
                            jobDate: job.jobDate,
                            jobUrl
                        });
                    }
                }
            } catch (emailError) {
                // Log email error but don't fail the job update
                console.error('Failed to send quote notification email:', emailError);
            }
        }

        return {
            success: true,
            job: updatedJob,
        };
    } catch (error) {
        return {
            success: false,
            error:
                error instanceof Error
                    ? error.message
                    : "An unexpected error occurred while updating the job status",
        };
    }
}

export async function createPublicJob(data: CreateJobInput, operatorId: string): Promise<any> {
    logSecurityEvent('PUBLIC_JOB_CREATION', { operatorId, action: 'create' });

    try {
        // Validate the input data using existing schema
        const validatedData = createJobSchema.parse(data);

        // Verify customer exists and belongs to operator
        const customer = await db.select({ id: customers.id })
            .from(customers)
            .where(and(
                eq(customers.id, validatedData.customerId),
                eq(customers.operatorId, operatorId),
                isNull(customers.deletedAt)
            ))
            .limit(1);

        if (customer.length === 0) {
            throw new Error("Customer not found or does not belong to the specified operator");
        }

        const jobData = {
            operatorId: operatorId,
            sourceId: validatedData.sourceId,
            customerId: validatedData.customerId,
            customerReference: validatedData.customerReference,
            vehicleClassId: validatedData.vehicleClassId,
            quoteStatus: validatedData.quoteStatus,
            bookingStatus: validatedData.bookingStatus,
            jobDate: validatedData.jobDate,
            type: validatedData.type,
            totalPrice: toCents(validatedData.totalPrice),
            journeyTypeId: validatedData.journeyTypeId && validatedData.journeyTypeId.trim() !== '' ? validatedData.journeyTypeId : null,
            luggageId: validatedData.luggageId && validatedData.luggageId.trim() !== '' ? validatedData.luggageId : null,
            notes: validatedData.notes,
            prefix: "B",
            createdAt: new Date(),
            updatedAt: new Date(),
        }

        const [newJob] = await db
            .insert(jobs)
            .values(jobData)
            .returning();

        if (!newJob) {
            throw new Error("Failed to insert job into database");
        }

        // Generate and update the prefix
        const prefix = generateJobPrefix(newJob.type as any, newJob.id);
        const [updatedJob] = await db
            .update(jobs)
            .set({ prefix })
            .where(eq(jobs.id, newJob.id))
            .returning();

        for (const journey of validatedData.journeys) {
            await createJobJourney(journey, newJob.id);
        }

        if (!updatedJob) {
            throw new Error("Failed to update job prefix");
        }

        return {
            success: true,
            job: updatedJob
        };
    } catch (error) {

        // Handle validation errors specifically
        if (error instanceof z.ZodError) {
            const validationErrors = error.errors.map(err =>
                `${err.path.join('.')}: ${err.message}`
            ).join(', ');
            return {
                success: false,
                error: `Validation failed: ${validationErrors}`
            };
        }
        // Handle other errors
        return {
            success: false,
            error: error instanceof Error ? error.message : "An unexpected error occurred while creating the job"
        };
    }
}

export async function updateJobDeclineReason(jobId: number, type: "quote" | "booking", reason: string): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_ACCESS", { operatorId, action: "updateDeclineReason", jobId });
        try {
            // Check if job exists and belongs to the operator
            const job = await db.select().from(jobs).where(
                and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId))
            );
            if (job.length === 0) {
                throw new Error("Job not found or you don't have permission to update it");
            }

            const updateData: any = {
                updatedAt: new Date(),
            };

            if (type === "quote") {
                updateData.quoteDeclineReason = reason;
            } else if (type === "booking") {
                updateData.bookingDeclineReason = reason;
            }

            const [updatedJob] = await db
                .update(jobs)
                .set(updateData)
                .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operatorId)))
                .returning();

            if (!updatedJob) {
                throw new Error("Failed to update job decline reason");
            }

            // Send email notification for quote decline
            if (type === "quote") {
                try {
                    // Get job details with customer information for email notification
                    const jobWithDetails = await getJobById(jobId);

                    if (jobWithDetails.success && jobWithDetails.data) {
                        const job = jobWithDetails.data;
                        const customerName = job.customer
                            ? `${job.customer.firstName} ${job.customer.lastName}`.trim()
                            : 'Unknown Customer';

                        // Get collection and destination addresses for the first journey
                        const firstJourney = job.journeys?.[0];
                        const collectionAddress = firstJourney?.collectionAddress
                            ? `${firstJourney.collectionAddress.line1}, ${firstJourney.collectionAddress.city}`
                            : undefined;
                        const destinationAddress = firstJourney?.destinationAddress
                            ? `${firstJourney.destinationAddress.line1}, ${firstJourney.destinationAddress.city}`
                            : undefined;

                        await sendQuoteDeclineNotification({
                            operatorId,
                            jobId,
                            customerName,
                            jobReference: job.prefix || `JOB-${jobId}`,
                            declineReason: reason,
                            totalPrice: fromCents(Number(job.totalPrice)), // ✅ Use consistent currency conversion
                            currency: '£', // TODO: Get from operator settings
                            jobDate: new Date(job.jobDate),
                            collectionAddress,
                            destinationAddress,
                            jobUrl: `${getBaseUrl()}/tms/jobs/quotes/${jobId}`
                        });
                    }
                } catch (emailError) {
                    // Don't fail the main operation if email fails
                }
            }

            return {
                success: true,
                job: updatedJob,
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : "An unexpected error occurred while updating the job decline reason",
            };
        }
    });
}



export async function updatePublicJobDeclineReason(operator_id: string, jobId: number, type: "quote" | "booking", reason: string): Promise<any> {
    if (operator_id) {

        logSecurityEvent("JOB_ACCESS", { operator_id, action: "updateDeclineReason", jobId });
    }
    try {
        // Check if job exists and belongs to the operator
        const job = await db.select().from(jobs).where(
            and(eq(jobs.id, jobId), eq(jobs.operatorId, operator_id))
        );
        if (job.length === 0) {
            throw new Error("Job not found or you don't have permission to update it");
        }

        const updateData: any = {
            updatedAt: new Date(),
        };

        if (type === "quote") {
            updateData.quoteDeclineReason = reason;
        } else if (type === "booking") {
            updateData.bookingDeclineReason = reason;
        }

        const [updatedJob] = await db
            .update(jobs)
            .set(updateData)
            .where(and(eq(jobs.id, jobId), eq(jobs.operatorId, operator_id)))
            .returning();

        if (!updatedJob) {
            throw new Error("Failed to update job decline reason");
        }

        // Send email notification for quote decline
        if (type === "quote") {
            try {
                // Get job details with customer information for email notification
                const jobWithDetails = await getPublicJobById(operator_id, jobId);

                if (jobWithDetails.success && jobWithDetails.job) {
                    const job = jobWithDetails.job;
                    const customerName = job.customer
                        ? `${job.customer.firstName} ${job.customer.lastName}`.trim()
                        : 'Unknown Customer';

                    // Get collection and destination addresses for the first journey
                    const firstJourney = job.journeys?.[0];
                    const collectionAddress = firstJourney?.collectionAddress
                        ? `${firstJourney.collectionAddress.line1}, ${firstJourney.collectionAddress.city}`
                        : undefined;
                    const destinationAddress = firstJourney?.destinationAddress
                        ? `${firstJourney.destinationAddress.line1}, ${firstJourney.destinationAddress.city}`
                        : undefined;

                    await sendQuoteDeclineNotification({
                        operatorId: operator_id,
                        jobId,
                        customerName,
                        jobReference: job.prefix || `JOB-${jobId}`,
                        declineReason: reason,
                        totalPrice: fromCents(Number(job.totalPrice)), // ✅ Use consistent currency conversion
                        currency: '£', // TODO: Get from operator settings
                        jobDate: new Date(job.jobDate),
                        collectionAddress,
                        destinationAddress,
                        jobUrl: `${getBaseUrl()}/tms/jobs/quotes/${jobId}`
                    });
                }
            } catch (emailError) {
                // Don't fail the main operation if email fails
            }
        }

        return {
            success: true,
            job: updatedJob,
        };
    } catch (error) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "An unexpected error occurred while updating the job decline reason",
        };
    }
}

export async function getAllJourneys() {
    return (
        withFailSafeObject(async (operatorId) => {
            logSecurityEvent("JOURNEYS_ACCESS", { operatorId, action: "getAll" });

            try {
                // Get all journeys for this operator by joining with jobs
                const journeysResult = await db
                    .select({
                        journey: journeys,
                        job: {
                            operatorId: jobs.operatorId
                        }
                    })
                    .from(journeys)
                    .leftJoin(jobs, eq(journeys.jobId, jobs.id))
                    .where(eq(jobs.operatorId, operatorId));

                // Extract just the journey data
                const journeysData = journeysResult.map(j => j.journey);

                // Get all addresses for these journeys
                const addressIds = new Set<number>();
                journeysData.forEach((journey) => {
                    if (journey.collectionAddressId)
                        addressIds.add(journey.collectionAddressId);
                    if (journey.destinationAddressId)
                        addressIds.add(journey.destinationAddressId);
                    if (journey.returnCollectionAddressId)
                        addressIds.add(journey.returnCollectionAddressId);
                    if (journey.returnDestinationAddressId)
                        addressIds.add(journey.returnDestinationAddressId);
                });

                // Only query addresses if we have address IDs
                const addressesResult =
                    addressIds.size > 0
                        ? await db
                            .select()
                            .from(addresses)
                            .where(inArray(addresses.id, Array.from(addressIds)))
                        : [];

                const addressesMap = new Map(
                    addressesResult.map((addr) => [addr.id, addr]),
                );

                // Get all vias (stops) for these journeys
                const journeyIds = journeysData.map((j) => j.id);
                const viasResult =
                    journeyIds.length > 0
                        ? await db
                            .select({
                                via: vias,
                                address: addresses,
                            })
                            .from(vias)
                            .leftJoin(addresses, eq(vias.addressId, addresses.id))
                            .where(inArray(vias.journeyId, journeyIds))
                        : [];

                // Transform the data to match frontend expectations
                const transformedJourneys = journeysData.map((journey) => {
                    const journeyVias = viasResult.filter(
                        (v) => v.via.journeyId === journey.id,
                    );

                    // Transform addresses
                    const transformAddress = (
                        addressId: number | null,
                        position: string,
                    ) => {
                        if (!addressId) return null;
                        const addr = addressesMap.get(addressId);
                        if (!addr) return null;

                        return {
                            id: addressId,
                            feedName: position,
                            icon: "",
                            name: addr.name || "",
                            firstLineAddress: addr.firstLineAddress || addr.name || "",
                            arrivalDate: addr.arrivalDate,
                            departureDate: addr.departureDate,
                            country: addr.country || "",
                            secondLineAddress: addr.secondLineAddress || "",
                            county: addr.county || "",
                            postCode: addr.postCode || "",
                            latitude: addr.latitude || "0",
                            longitude: addr.longitude || "0",
                            passengers: addr.passengers || 0,
                        };
                    };

                    // Transform stops
                    const stops = journeyVias
                        .filter((v) => v.via.type === "pickup")
                        .map((v, index) => {
                            const addr = v.address;
                            if (!addr) return null;
                            return {
                                id: addr.id,
                                feedName: `Stop ${index + 1}`,
                                icon: "",
                                name: addr.name || "",
                                firstLineAddress: addr.firstLineAddress || addr.name || "",
                                arrivalDate: addr.arrivalDate,
                                departureDate: addr.departureDate,
                                country: addr.country || "",
                                secondLineAddress: addr.secondLineAddress || "",
                                county: addr.county || "",
                                postCode: addr.postCode || "",
                                latitude: addr.latitude || "0",
                                longitude: addr.longitude || "0",
                                passengers: addr.passengers || 0,
                            };
                        })
                        .filter(Boolean);

                    const returnStops = journeyVias
                        .filter((v) => v.via.type === "drop_off")
                        .map((v, index) => {
                            const addr = v.address;
                            if (!addr) return null;
                            return {
                                id: addr.id,
                                feedName: `Return Stop ${index + 1}`,
                                icon: "",
                                name: addr.name || "",
                                firstLineAddress: addr.firstLineAddress || addr.name || "",
                                arrivalDate: addr.arrivalDate,
                                departureDate: addr.departureDate,
                                country: addr.country || "",
                                secondLineAddress: addr.secondLineAddress || "",
                                county: addr.county || "",
                                postCode: addr.postCode || "",
                                latitude: addr.latitude || "0",
                                longitude: addr.longitude || "0",
                                passengers: addr.passengers || 0,
                            };
                        })
                        .filter(Boolean);

                    return {
                        id: journey.id,
                        jobId: journey.jobId,
                        return: journey.isReturn || false,
                        distance: "",
                        time: "",
                        name: journey.name || "",
                        flightNumber: journey.flightNumber || "",
                        totalPrice: fromCents(Number(journey.totalPrice) || 0),
                        isFlightEnabled: journey.isFlightEnabled || false,
                        collection: transformAddress(
                            journey.collectionAddressId,
                            "Collection",
                        ),
                        destination: transformAddress(
                            journey.destinationAddressId,
                            "Destination",
                        ),
                        stops,
                        returnCollection: transformAddress(
                            journey.returnCollectionAddressId,
                            "Return Collection",
                        ),
                        returnDestination: transformAddress(
                            journey.returnDestinationAddressId,
                            "Return Destination",
                        ),
                        returnStops,
                    };
                });

                return {
                    success: true,
                    data: transformedJourneys,
                };
            } catch (error) {
                return {
                    success: false,
                    error: error instanceof Error ? error.message : "Unknown error",
                };
            }
        }) || { success: false, error: "Authentication failed" }
    );
}

export async function getQuoteStats(): Promise<any> {
    const result = await withFailSafeObject(async (operatorId) => {
        logSecurityEvent("GET_QUOTE_STATS", { operatorId });

        try {
            const now = new Date();
            const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const startOfWeek = new Date(now);
            startOfWeek.setDate(now.getDate() - now.getDay());
            const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
            const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

            // Base conditions
            const baseCondition = eq(jobs.operatorId, operatorId);
            const quoteCondition = and(baseCondition, eq(jobs.type, "Quote"));
            const bookingCondition = and(baseCondition, eq(jobs.type, "Booking"));

            // Today's metrics
            const todayQuotesResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(quoteCondition, gte(jobs.createdAt, startOfToday)));

            const todayBookingsResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(bookingCondition, gte(jobs.createdAt, startOfToday)));

            // This week's metrics
            const thisWeekQuotesResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(quoteCondition, gte(jobs.createdAt, startOfWeek)));

            const thisWeekBookingsResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(bookingCondition, gte(jobs.createdAt, startOfWeek)));

            // This month's metrics
            const thisMonthQuotesResult = await db
                .select({ count: count(), totalValue: sum(jobs.totalPrice) })
                .from(jobs)
                .where(and(quoteCondition, gte(jobs.createdAt, startOfMonth)));

            const thisMonthBookingsResult = await db
                .select({ count: count(), totalValue: sum(jobs.totalPrice) })
                .from(jobs)
                .where(and(bookingCondition, gte(jobs.createdAt, startOfMonth)));

            // Last month's metrics for comparison
            const lastMonthQuotesResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(
                    quoteCondition,
                    gte(jobs.createdAt, startOfLastMonth),
                    lte(jobs.createdAt, endOfLastMonth)
                ));

            const lastMonthBookingsResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(
                    bookingCondition,
                    gte(jobs.createdAt, startOfLastMonth),
                    lte(jobs.createdAt, endOfLastMonth)
                ));

            // Average quote value
            const avgQuoteValueResult = await db
                .select({ avg: avg(jobs.totalPrice) })
                .from(jobs)
                .where(quoteCondition);

            // Quote status breakdown
            const statusBreakdownResult = await db
                .select({
                    status: jobs.quoteStatus,
                    count: count(),
                    totalValue: sum(jobs.totalPrice)
                })
                .from(jobs)
                .where(quoteCondition)
                .groupBy(jobs.quoteStatus);

            // Journey type breakdown
            const journeyTypeBreakdownResult = await db
                .select({
                    journeyTypeId: jobs.journeyTypeId,
                    journeyTypeName: journeyType.name,
                    count: count(),
                    totalValue: sum(jobs.totalPrice)
                })
                .from(jobs)
                .leftJoin(journeyType, eq(jobs.journeyTypeId, journeyType.id))
                .where(quoteCondition)
                .groupBy(jobs.journeyTypeId, journeyType.name);

            // Source breakdown
            const sourceBreakdownResult = await db
                .select({
                    sourceId: jobs.sourceId,
                    sourceName: source.name,
                    count: count(),
                    totalValue: sum(jobs.totalPrice),
                    conversionCount: sql<number>`COUNT(CASE WHEN EXISTS(SELECT 1 FROM ${jobs} j2 WHERE j2.${jobs.customerId} = ${jobs.customerId} AND j2.${jobs.type} = 'Booking' AND j2.${jobs.operatorId} = ${operatorId}) THEN 1 END)`
                })
                .from(jobs)
                .leftJoin(source, eq(jobs.sourceId, source.id))
                .where(quoteCondition)
                .groupBy(jobs.sourceId, source.name);

            // Recent quotes activity
            const recentQuotesResult = await db
                .select({
                    id: jobs.id,
                    prefix: jobs.prefix,
                    quoteStatus: jobs.quoteStatus,
                    totalPrice: jobs.totalPrice,
                    createdAt: jobs.createdAt,
                    customerFirstName: customers.firstName,
                    customerLastName: customers.lastName,
                    businessName: businesses.name,
                })
                .from(jobs)
                .leftJoin(customers, eq(jobs.customerId, customers.id))
                .leftJoin(businesses, eq(customers.businessId, businesses.id))
                .where(quoteCondition)
                .orderBy(desc(jobs.createdAt))
                .limit(10);

            // Calculate conversion rates
            const todayQuotes = Number(todayQuotesResult[0]?.count || 0);
            const todayBookings = Number(todayBookingsResult[0]?.count || 0);
            const thisWeekQuotes = Number(thisWeekQuotesResult[0]?.count || 0);
            const thisWeekBookings = Number(thisWeekBookingsResult[0]?.count || 0);
            const thisMonthQuotes = Number(thisMonthQuotesResult[0]?.count || 0);
            const thisMonthBookings = Number(thisMonthBookingsResult[0]?.count || 0);
            const lastMonthQuotes = Number(lastMonthQuotesResult[0]?.count || 0);
            const lastMonthBookings = Number(lastMonthBookingsResult[0]?.count || 0);

            const todayConversionRate = todayQuotes > 0 ? (todayBookings / todayQuotes) * 100 : 0;
            const thisWeekConversionRate = thisWeekQuotes > 0 ? (thisWeekBookings / thisWeekQuotes) * 100 : 0;
            const thisMonthConversionRate = thisMonthQuotes > 0 ? (thisMonthBookings / thisMonthQuotes) * 100 : 0;
            const lastMonthConversionRate = lastMonthQuotes > 0 ? (lastMonthBookings / lastMonthQuotes) * 100 : 0;

            const avgQuoteValue = Number(avgQuoteValueResult[0]?.avg || 0);
            const thisMonthQuoteValue = Number(thisMonthQuotesResult[0]?.totalValue || 0);
            const thisMonthBookingValue = Number(thisMonthBookingsResult[0]?.totalValue || 0);

            // Calculate trends
            const calculateTrend = (current: number, previous: number) => {
                if (previous === 0) return { value: 0, isPositive: current >= 0 };
                const change = ((current - previous) / previous) * 100;
                return { value: Math.abs(change), isPositive: change >= 0 };
            };

            const conversionTrend = calculateTrend(thisMonthConversionRate, lastMonthConversionRate);
            const quoteTrend = calculateTrend(thisMonthQuotes, lastMonthQuotes);

            // Process breakdown data
            const statusBreakdown = statusBreakdownResult.map(item => ({
                status: item.status || 'Unknown',
                count: Number(item.count),
                totalValue: Number(item.totalValue || 0),
                percentage: thisMonthQuotes > 0 ? (Number(item.count) / thisMonthQuotes) * 100 : 0
            }));

            const journeyTypeBreakdown = journeyTypeBreakdownResult.map(item => ({
                journeyTypeId: item.journeyTypeId,
                name: item.journeyTypeName || 'Unknown',
                count: Number(item.count),
                totalValue: Number(item.totalValue || 0),
                percentage: thisMonthQuotes > 0 ? (Number(item.count) / thisMonthQuotes) * 100 : 0
            }));

            const sourceBreakdown = sourceBreakdownResult.map(item => ({
                sourceId: item.sourceId,
                name: item.sourceName || 'Direct',
                count: Number(item.count),
                totalValue: Number(item.totalValue || 0),
                conversionRate: Number(item.count) > 0 ? (Number(item.conversionCount) / Number(item.count)) * 100 : 0,
                percentage: thisMonthQuotes > 0 ? (Number(item.count) / thisMonthQuotes) * 100 : 0
            }));

            return {
                success: true,
                data: {
                    // Core metrics
                    todayQuotes,
                    todayBookings,
                    todayConversionRate,
                    thisWeekQuotes,
                    thisWeekBookings,
                    thisWeekConversionRate,
                    thisMonthQuotes,
                    thisMonthBookings,
                    thisMonthConversionRate,
                    thisMonthQuoteValue,
                    thisMonthBookingValue,
                    avgQuoteValue,

                    // Trends
                    conversionTrend,
                    quoteTrend,

                    // Breakdowns
                    statusBreakdown,
                    journeyTypeBreakdown,
                    sourceBreakdown,

                    // Recent activity
                    recentQuotes: recentQuotesResult.map(quote => ({
                        ...quote,
                        totalPrice: Number(quote.totalPrice || 0),
                        customerName: `${quote.customerFirstName || ''} ${quote.customerLastName || ''}`.trim(),
                        businessName: quote.businessName
                    }))
                }
            };
        } catch (error) {
            console.error("Error fetching quote stats:", error);
            return {
                success: false,
                error: error instanceof Error ? error.message : "Failed to fetch quote statistics"
            };
        }
    });

    return result || { success: false, error: "Authentication failed" };
}

export async function getConversionRateStats(): Promise<any> {
    const result = await withFailSafeObject(async (operatorId) => {
        logSecurityEvent("GET_CONVERSION_STATS", { operatorId });

        try {
            // Get ALL jobs (both current quotes and converted bookings)
            // Since converted quotes become bookings, we need to count all jobs that were ever quotes
            const allJobsResult = await db
                .select({
                    id: jobs.id,
                    customerId: jobs.customerId,
                    totalPrice: jobs.totalPrice,
                    createdAt: jobs.createdAt,
                    type: jobs.type,
                    quoteStatus: jobs.quoteStatus,
                    bookingStatus: jobs.bookingStatus
                })
                .from(jobs)
                .where(eq(jobs.operatorId, operatorId));

            // Separate current quotes from converted bookings
            const currentQuotes = allJobsResult.filter(job => job.type === "Quote");
            const convertedBookings = allJobsResult.filter(job => job.type === "Booking");

            // Calculate totals
            const totalCurrentQuotes = currentQuotes.length;
            const totalConvertedBookings = convertedBookings.length;
            const totalOriginalQuotes = totalCurrentQuotes + totalConvertedBookings; // All jobs that started as quotes

            // Calculate conversion rate: converted bookings / total original quotes
            const conversionRate = totalOriginalQuotes > 0 ? (totalConvertedBookings / totalOriginalQuotes) * 100 : 0;

            // Customer-based metrics for additional context
            const quoteCustomerIds = new Set(currentQuotes.map(q => q.customerId));
            const bookingCustomerIds = new Set(convertedBookings.map(b => b.customerId));
            const totalQuoteCustomers = quoteCustomerIds.size;
            const totalBookingCustomers = bookingCustomerIds.size;

            // Debug logging
            console.log("🔍 SERVER CONVERSION DEBUG (CORRECTED):", {
                totalCurrentQuotes,
                totalConvertedBookings,
                totalOriginalQuotes,
                conversionRate: `${conversionRate.toFixed(1)}%`,
                totalQuoteCustomers,
                totalBookingCustomers,
                currentQuotesSample: currentQuotes.slice(0, 3).map(q => ({ id: q.id, type: q.type, customerId: q.customerId, totalPrice: q.totalPrice })),
                convertedBookingsSample: convertedBookings.slice(0, 3).map(b => ({ id: b.id, type: b.type, customerId: b.customerId, totalPrice: b.totalPrice }))
            });

            // Calculate total values
            const totalQuoteValue = currentQuotes.reduce((sum, q) => sum + (Number(q.totalPrice) || 0), 0);
            const totalBookingValue = convertedBookings.reduce((sum, b) => sum + (Number(b.totalPrice) || 0), 0);

            return {
                success: true,
                data: {
                    totalQuotes: totalCurrentQuotes,
                    totalBookings: totalConvertedBookings,
                    totalQuoteCustomers,
                    convertedCustomers: totalConvertedBookings, // Number of converted bookings
                    conversionRate, // Corrected conversion rate
                    totalOriginalQuotes, // Total jobs that started as quotes
                    totalQuoteValue,
                    totalBookingValue,
                    // Return ALL original quotes (current + converted) for time-based stats
                    recentQuotes: allJobsResult // ALL jobs that were originally quotes (no limit for accurate time calculations)
                }
            };
        } catch (error) {
            console.error("Error fetching conversion stats:", error);
            return {
                success: false,
                error: error instanceof Error ? error.message : "Failed to fetch conversion statistics"
            };
        }
    });

    return result || { success: false, error: "Authentication failed" };
}

export async function getJobStatusCounts(): Promise<any> {
    return withFailSafeObject(async (operatorId) => {
        logSecurityEvent("JOB_STATUS_COUNTS", { operatorId, action: "get" });

        try {
            // Get counts for quotes with "New" status
            const newQuotesResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(
                    eq(jobs.operatorId, operatorId),
                    eq(jobs.type, "Quote"),
                    eq(jobs.quoteStatus, "New")
                ));

            // Get counts for bookings with "New" status  
            const newBookingsResult = await db
                .select({ count: count() })
                .from(jobs)
                .where(and(
                    eq(jobs.operatorId, operatorId),
                    eq(jobs.type, "Booking"),
                    eq(jobs.bookingStatus, "New")
                ));

            const newQuotes = Number(newQuotesResult[0]?.count ?? 0);
            const newBookings = Number(newBookingsResult[0]?.count ?? 0);

            return {
                success: true,
                data: {
                    newQuotes,
                    newBookings
                }
            };
        } catch (error) {
            console.error("Error fetching job status counts:", error);
            return {
                success: false,
                error: error instanceof Error ? error.message : "Failed to fetch job status counts"
            };
        }
    });
}

