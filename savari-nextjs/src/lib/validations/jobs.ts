import { z } from "zod";
import { BOOKING_STATUS, JOB_TYPE, QUOTE_STATUS } from "~/types/entities/jobs";

const addressSchema = z.object({
    id: z.number().optional(), // For updates
    feedName: z.string().optional(),
    icon: z.string().optional(),
    name: z.string().min(1, 'name is required'),
    arrivalDate: z.date().nullable().refine((val) => val !== null, { message: "Arrival Date is required" }),
    departureDate: z.date().nullable().refine((val) => val !== null, { message: "Departure Date is required" }),
    firstLineAddress: z.string().optional(),
    secondLineAddress: z.string().optional(),
    country: z.string().optional(),
    county: z.string().optional(),
    postCode: z.string().optional(),
    latitude: z.string().min(1, "Latitude is required"),
    longitude: z.string().min(1, "Longitude is required"),
    // passengers: z.coerce.number().min(0, "Number of passengers must be 0 or more"),
    passengers: z.coerce.number({
        required_error: "Number of passengers is required",
        invalid_type_error: "Number of passengers must be greater than or equal to 0",
    }).refine((val) => val >= 0, {
        message: "Number of passengers must be greater than or equal to 0",
    }),
});

const movementSchema = z.object({
    id: z.number().optional(), // For updates
    vehicleTypeId: z.string().min(1, "Vehicle type is required"),
    price: z.coerce.number({
        required_error: "Vehicle price is required",
        invalid_type_error: "Price must be greater than or equal to 0",
    }).refine((val) => val >= 0, {
        message: "Price must be greater than or equal to 0",
    }),
    vat: z.string().min(1, "VAT is required"),
    vatType: z.string().default("").optional(),
    totalPrice: z.number().default(0),
    numberOfDrivers: z.number().default(0).optional(),
    totalVatPrice: z.number().default(0),
});

const journeySchema = z.object({
    id: z.number().optional(), // For updates
    name: z.string().min(1, "Name is required"),
    return: z.boolean(),
    distance: z.string().optional(),
    time: z.string().optional(),
    totalPrice: z.number().default(0),
    // start: addressSchema,
    flightNumber: z.string().optional(),
    isFlightEnabled: z.boolean().optional(),
    collection: addressSchema,
    destination: addressSchema,
    stops: z.array(addressSchema).optional(),
    returnCollection: addressSchema.optional(),
    returnDestination: addressSchema.optional(),
    returnStops: z.array(addressSchema).optional(),
    // finish: addressSchema,
    movements: z.array(movementSchema).min(1, "At least one movement is required"),
});
// .superRefine((data, ctx) => {
//     if (data.isFlightEnabled && !data.flightNumber) {
//         ctx.addIssue({
//             path: ["flightNumber"],
//             code: z.ZodIssueCode.custom,
//             message: "Flight number is required when flight is enabled",
//         });
//     }
// });


// Base job validation schemas
const createJobSchema = z.object({
    id: z.number().optional(),
    customerId: z.string().min(1, "Customer is required"),
    sourceId: z.string().min(1, "Source is required"),
    vehicleClassId: z.string().min(1, "Vehicle class is required"),
    journeyTypeId: z.string().optional(), // Made optional
    luggageId: z.string().optional(), // Made optional
    customerReference: z.string().optional(),
    quoteStatus: z.enum([QUOTE_STATUS.NEW, QUOTE_STATUS.OPEN, QUOTE_STATUS.DECLINED]).default(QUOTE_STATUS.NEW),
    bookingStatus: z.enum([BOOKING_STATUS.NEW, BOOKING_STATUS.PROVISIONAL, BOOKING_STATUS.CONFIRMED, BOOKING_STATUS.CANCELLED]).default(BOOKING_STATUS.NEW),
    type: z.enum([JOB_TYPE.QUOTE, JOB_TYPE.BOOKING]),
    totalPrice: z.number().min(0).default(0),
    notes: z.string().optional(),
    journeys: z.array(journeySchema),
    prefix: z.string().optional(),
    quoteDeclineReason: z.string().optional(),
    bookingDeclineReason: z.string().optional(),
    jobDate: z.date().nullable().refine((val) => val !== null, { message: "Job Date is required" }).default(null),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type JourneyInput = z.infer<typeof journeySchema>;
export type MovementInput = z.infer<typeof movementSchema>

// Type for complete job with all related data (used in getJobById)
export interface TransformedJob {
    id: number;
    customerId: string;
    sourceId: string;
    customerReference?: string;
    quoteStatus: string;
    bookingStatus: string;
    jobDate: Date | undefined;
    type: string;
    totalPrice: number;
    vehicleClassId: string;
    journeyTypeId: string;
    luggageId?: string;
    notes?: string;
    prefix: string;
    statusUpdatedAt?: Date | null;
    cancelledBy?: string | null;
    cancellationReason?: string | null;
    createdAt: Date;
    updatedAt: Date;
    customer: {
        id: string;
        firstName: string;
        lastName: string | null;
        email: string | null;
        phone: string | null;
    } | null;
    journeys: Array<{
        id?: number; // Include ID for upsert functionality
        return: boolean;
        distance: string;
        time: string;
        name: string;
        totalPrice: number;
        flightNumber: string;
        isFlightEnabled: boolean;
        collection: AddressInput | null;
        destination: AddressInput | null;
        stops: AddressInput[];
        returnCollection: AddressInput | null;
        returnDestination: AddressInput | null;
        returnStops: AddressInput[];
        movements: Array<MovementInput & { id?: number }>; // Include ID for movements
    }>;
}

export { addressSchema, createJobSchema, journeySchema, movementSchema };

// Business validation functions (keeping for potential future use)
export function validateJobStatusUpdate(
    currentStatus: { quoteStatus: string; bookingStatus: string },
    newStatus: { quoteStatus?: string; bookingStatus?: string }
): { valid: boolean; error?: string } {
    // Add business logic here if needed
    return { valid: true };
}

export function validateJobCancellation(
    job: { type: string; bookingStatus: string; quoteStatus: string },
    cancellationReason?: string
): { valid: boolean; error?: string } {
    if (job.type === 'Booking' && job.bookingStatus === 'Confirmed' && !cancellationReason) {
        return {
            valid: false,
            error: "Cancellation reason is required for confirmed bookings"
        };
    }
    return { valid: true };
}


export const getJobsSchema = z.object({
    page: z.number().int().positive().default(1),
    limit: z.number().int().positive().max(100).default(10),
    search: z.string().optional(),
    type: z.enum(["Quote", "Booking"]).optional(),
    quoteStatus: z.enum(["New", "Open", "Declined"]).optional(),
    bookingStatus: z.enum(["New", "Provisional", "Confirmed", "Cancelled"]).optional(),
    sortBy: z.enum(["prefix", "jobDate", "createdAt", "updatedAt"]).default("jobDate"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
    jobDate: z.number().int().positive().optional(),
    customerId: z.string().optional(),
});



// default values for createJobSchema
import { createNewAddress } from "~/constants/jobs";

export const createQuoteDefaultValue = {
    customerId: "",
    sourceId: "",
    customerReference: "",
    quoteStatus: "New" as const,
    bookingStatus: "New" as const,
    jobDate: undefined,
    journeyTypeId: undefined,
    vehicleClassId: "",
    luggageId: undefined,
    notes: "",
    type: "Quote" as const,
    totalPrice: 0,
    quoteDeclineReason: "",
    bookingDeclineReason: "",
    journeys: [
        {
            return: false,
            flightNumber: "",
            isFlightEnabled: false,
            name: "Journey 1",
            totalPrice: 0,
            collection: createNewAddress({
                feedName: "Collection",
            }),
            destination: createNewAddress({
                feedName: "Destination",
                passengers: 0,
            }),
            stops: [],
            movements: [],
            returnStops: []
        }
    ],
}