"use server";

import { eq } from "drizzle-orm";
import { db } from "~/db/drizzle";
import { driverMovements, movements } from "~/db/schema/jobs-schema";
import { withFailSafeObject } from "~/lib/utils/security-helpers";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// Helper function to update movement status based on driver assignment only
async function updateMovementStatus(movementId: number) {
    // Check if driver is assigned - only driver affects status now
    const driverAssignment = await db
        .select()
        .from(driverMovements)
        .where(eq(driverMovements.movementId, movementId))
        .limit(1);

    const hasDriver = driverAssignment.length > 0;

    // Status is based only on driver assignment
    const newStatus = hasDriver ? 'Assigned' : 'Unassigned';

    await db
        .update(movements)
        .set({
            status: newStatus,
            updatedAt: new Date(),
        })
        .where(eq(movements.id, movementId));

    return newStatus;
}

// Helper function to get updated movement data
async function getUpdatedMovementData(movementId: number) {
    // Get updated movement with all data
    const updatedMovement = await db
        .select({
            id: movements.id,
            journeyId: movements.journeyId,
            vehicleId: movements.vehicleId,
            vehicleTypeId: movements.vehicleTypeId,
            price: movements.price,
            vat: movements.vat,
            totalPrice: movements.totalPrice,
            status: movements.status,
            createdAt: movements.createdAt,
            updatedAt: movements.updatedAt,
        })
        .from(movements)
        .where(eq(movements.id, movementId))
        .limit(1);

    // Get driver assignment separately
    const driverAssignment = await db
        .select({
            driverId: driverMovements.driverId,
        })
        .from(driverMovements)
        .where(eq(driverMovements.movementId, movementId))
        .limit(1);

    if (!updatedMovement[0]) {
        return null;
    }

    return {
        ...updatedMovement[0],
        driverId: driverAssignment[0]?.driverId || null,
    };
}

// Assign Driver
export async function assignDriver(input: {
    movementId: number;
    driverId: string;
}) {
    return withFailSafeObject(async () => {
        const { movementId, driverId } = input;

        await getUserSessionOrThrow();

        // Remove any existing driver assignment for this movement
        await db
            .delete(driverMovements)
            .where(eq(driverMovements.movementId, movementId));

        // Insert the new driver assignment
        await db
            .insert(driverMovements)
            .values({
                movementId,
                driverId,
            });

        // Update movement status (will be 'Assigned' since driver is assigned)
        const newStatus = await updateMovementStatus(movementId);

        // Get updated movement data
        const updatedMovement = await getUpdatedMovementData(movementId);

        if (!updatedMovement) {
            return {
                success: false,
                error: "Movement not found.",
                updatedMovement: null,
                newStatus: null,
            };
        }

        return {
            success: true,
            updatedMovement,
            newStatus,
        };
    });
}

// Unassign Driver
export async function unassignDriver(input: {
    movementId: number;
}) {
    return withFailSafeObject(async () => {
        const { movementId } = input;

        await getUserSessionOrThrow();

        // Remove driver assignment
        await db
            .delete(driverMovements)
            .where(eq(driverMovements.movementId, movementId));

        // Update movement status (will be 'Unassigned' since no driver)
        const newStatus = await updateMovementStatus(movementId);

        // Get updated movement data
        const updatedMovement = await getUpdatedMovementData(movementId);

        if (!updatedMovement) {
            return {
                success: false,
                error: "Movement not found.",
                updatedMovement: null,
                newStatus: null,
            };
        }

        return {
            success: true,
            updatedMovement,
            newStatus,
        };
    });
}

// Assign Vehicle
export async function assignVehicle(input: {
    movementId: number;
    vehicleId: string;
}) {
    return withFailSafeObject(async () => {
        const { movementId, vehicleId } = input;

        await getUserSessionOrThrow();

        // Update vehicle assignment
        await db
            .update(movements)
            .set({
                vehicleId,
                updatedAt: new Date(),
            })
            .where(eq(movements.id, movementId));

        // Status doesn't change for vehicle assignment, but we still need to get current status
        const currentMovement = await db
            .select({ status: movements.status })
            .from(movements)
            .where(eq(movements.id, movementId))
            .limit(1);

        const currentStatus = currentMovement[0]?.status || 'Unassigned';

        // Get updated movement data
        const updatedMovement = await getUpdatedMovementData(movementId);

        if (!updatedMovement) {
            return {
                success: false,
                error: "Movement not found.",
                updatedMovement: null,
                newStatus: null,
            };
        }

        return {
            success: true,
            updatedMovement,
            newStatus: currentStatus,
        };
    });
}

// Unassign Vehicle
export async function unassignVehicle(input: {
    movementId: number;
}) {
    return withFailSafeObject(async () => {
        const { movementId } = input;

        await getUserSessionOrThrow();

        // Remove vehicle assignment
        await db
            .update(movements)
            .set({
                vehicleId: null,
                updatedAt: new Date(),
            })
            .where(eq(movements.id, movementId));

        // Status doesn't change for vehicle unassignment, but we still need to get current status
        const currentMovement = await db
            .select({ status: movements.status })
            .from(movements)
            .where(eq(movements.id, movementId))
            .limit(1);

        const currentStatus = currentMovement[0]?.status || 'Unassigned';

        // Get updated movement data
        const updatedMovement = await getUpdatedMovementData(movementId);

        if (!updatedMovement) {
            return {
                success: false,
                error: "Movement not found.",
                updatedMovement: null,
                newStatus: null,
            };
        }

        return {
            success: true,
            updatedMovement,
            newStatus: currentStatus,
        };
    });
}