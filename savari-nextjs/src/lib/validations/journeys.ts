// ~/lib/validations/journeys.ts
import { z } from 'zod'

// Define your address type (similar to what's in your transform function)
export const addressSchema = z.object({
    id: z.number(),
    feedName: z.string(),
    icon: z.string(),
    name: z.string(),
    firstLineAddress: z.string(),
    arrivalDate: z.string().nullable(),
    departureDate: z.string().nullable(),
    country: z.string(),
    secondLineAddress: z.string(),
    county: z.string(),
    postCode: z.string(),
    latitude: z.string(),
    longitude: z.string(),
    passengers: z.number(),
})

export const stopSchema = addressSchema.extend({
    feedName: z.string().regex(/^(Stop|Return Stop) \d+$/),
})

export const journeySchema = z.object({
    id: z.number(),
    jobId: z.number(),
    return: z.boolean(),
    distance: z.string(),
    time: z.string(),
    name: z.string(),
    flightNumber: z.string(),
    totalPrice: z.number(),
    isFlightEnabled: z.boolean(),
    collection: addressSchema.nullable(),
    destination: addressSchema.nullable(),
    stops: z.array(stopSchema),
    returnCollection: addressSchema.nullable(),
    returnDestination: addressSchema.nullable(),
    returnStops: z.array(stopSchema),
})

export type TransformedJourney = z.infer<typeof journeySchema>