import { useMemo } from "react";
import { z } from "zod";
import { createNewAddress } from "~/constants/jobs";
import { createJobSchema, type TransformedJob } from "~/lib/validations/jobs";

// Memoized transformation function to avoid expensive recalculations
export function useMemoizedJobTransform(job: TransformedJob | null) {
    return useMemo(() => {
        if (!job) return null;

        return transformJobToFormData(job);
    }, [job?.id, job?.totalPrice, job?.journeys?.length]); // Only recompute when key properties change
}

// Optimized transformation function with better performance
function transformJobToFormData(job: TransformedJob): z.infer<typeof createJobSchema> {
    const transformAddress = (addr: any) => {
        if (!addr) return null;
        return {
            ...addr,
            arrivalDate: addr.arrivalDate,
            departureDate: addr.departureDate
        };
    };

    return {
        id: job.id,
        customerId: job.customerId,
        sourceId: job.sourceId,
        customerReference: job.customerReference || "",
        quoteStatus: job.quoteStatus as any,
        bookingStatus: job.bookingStatus as any,
        jobDate: job.jobDate as Date,
        type: job.type as any,
        totalPrice: job.totalPrice,
        prefix: job.prefix || "",
        vehicleClassId: job.vehicleClassId,
        journeyTypeId: job.journeyTypeId,
        luggageId: job.luggageId || "",
        notes: job.notes || "",
        journeys: job.journeys.map(journey => ({
            id: journey.id,
            return: journey.return,
            distance: journey.distance,
            time: journey.time,
            name: journey.name,
            totalPrice: journey.totalPrice || 0,
            flightNumber: journey.flightNumber,
            isFlightEnabled: journey.isFlightEnabled,
            collection: transformAddress(journey.collection) || createNewAddress({ feedName: "Collection" }),
            destination: transformAddress(journey.destination) || createNewAddress({ feedName: "Destination" }),
            stops: journey.stops?.map(transformAddress).filter(Boolean) || [],
            returnCollection: transformAddress(journey.returnCollection) || undefined,
            returnDestination: transformAddress(journey.returnDestination) || undefined,
            returnStops: journey.returnStops?.map(transformAddress).filter(Boolean) || [],
            movements: journey.movements || [],
        }))
    };
} 