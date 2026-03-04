import { and, eq, isNull } from "drizzle-orm";
import { DateTime } from "luxon";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { customers } from "~/db/schema/customer-schema";
import { journey } from "~/db/schema/journey-type-schema";
import { luggageType } from "~/db/schema/luggage-type-schema";
import { source } from "~/db/schema/source-schema";
import { vehicleClasses } from "~/db/schema/vehicle-classes-schema";
import { createOperatorHash, isValidUuid } from "~/lib/utils/idHasher";
import {
    type AddressInput,
    type CreateJobInput,
    type JourneyInput
} from "~/lib/validations/jobs";
import { createPublicJob } from "~/server/jobs";

// Public API validation schemas (simplified for external use)
const publicAddressSchema = z.object({
    name: z.string().min(1, "Name is required"),
    firstLineAddress: z.string().optional(),
    secondLineAddress: z.string().optional(),
    country: z.string().optional(),
    county: z.string().optional(),
    postCode: z.string().optional(),
    latitude: z.string().optional(),
    longitude: z.string().optional(),
    passengers: z.number().default(0),
    arrivalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})?$/, "Invalid datetime format. Use YYYY-MM-DD HH:mm:ss or YYYY-MM-DDTHH:mm:ss format").optional(),
    departureDate: z.string().regex(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{3})?(?:Z|[+-]\d{2}:\d{2})?$/, "Invalid datetime format. Use YYYY-MM-DD HH:mm:ss or YYYY-MM-DDTHH:mm:ss format").optional(),
});

const publicJourneySchema = z.object({
    name: z.string().optional(),
    flightNumber: z.string().optional(),
    return: z.boolean().default(false),
    collection: publicAddressSchema,
    destination: publicAddressSchema,
    stops: z.array(publicAddressSchema).optional(),
    returnCollection: publicAddressSchema.optional(),
    returnDestination: publicAddressSchema.optional(),
    returnStops: z.array(publicAddressSchema).optional(),
});

const publicJobSchema = z.object({
    customerName: z.string().min(1, "Customer name is required"),
    customerEmail: z.string().email("Valid email is required"),
    customerPhone: z.string().optional(),
    vehicleClassId: z.string().optional(),
    luggageTypeId: z.string().optional(),
    journeyTypeId: z.string().optional(),
    notes: z.string().optional(),
    journeys: z.array(publicJourneySchema).min(1, "At least one journey is required"),
});

// Helper function to get operator timezone
async function getOperatorTimezone(operatorId: string): Promise<string> {
    const [operatorData] = await db
        .select({ timeZone: operator.timeZone })
        .from(operator)
        .where(eq(operator.id, operatorId))
        .limit(1);

    return operatorData?.timeZone || "Europe/London"; // Default fallback
}

// Helper function to find or create source
async function findOrCreateSource(operatorId: string): Promise<string> {
    // First try to find existing "Website" source
    const [existingSource] = await db
        .select({ id: source.id })
        .from(source)
        .where(and(
            eq(source.operatorId, operatorId),
            eq(source.name, "Website"),
            isNull(source.deletedAt)
        ))
        .limit(1);

    if (existingSource) {
        return existingSource.id;
    }

    // Create new "Website" source
    const sourceId = crypto.randomUUID();
    await db.insert(source).values({
        id: sourceId,
        operatorId,
        name: "Website",
        position: 0,
        createdBy: "system",
        updatedBy: "system",
    });

    return sourceId;
}

// Helper function to validate vehicle class ID
async function validateVehicleClassId(vehicleClassId: string | undefined, operatorId: string): Promise<string | null> {
    if (!vehicleClassId) {
        return null;
    }

    try {
        const [existingVehicleClass] = await db
            .select({ id: vehicleClasses.id })
            .from(vehicleClasses)
            .where(and(
                eq(vehicleClasses.operatorId, operatorId),
                eq(vehicleClasses.id, vehicleClassId),
                isNull(vehicleClasses.deletedAt)
            ))
            .limit(1);

        return existingVehicleClass ? existingVehicleClass.id : null;
    } catch (error) {
        return null;
    }
}

// Helper function to validate luggage type ID
async function validateLuggageTypeId(luggageTypeId: string | undefined, operatorId: string): Promise<string | null> {
    if (!luggageTypeId) {
        return null;
    }

    try {
        const [existingLuggageType] = await db
            .select({ id: luggageType.id })
            .from(luggageType)
            .where(and(
                eq(luggageType.operatorId, operatorId),
                eq(luggageType.id, luggageTypeId),
                isNull(luggageType.deletedAt)
            ))
            .limit(1);

        return existingLuggageType ? existingLuggageType.id : null;
    } catch (error) {
        return null;
    }
}

// Helper function to find or create customer
async function findOrCreateCustomer(customerData: {
    name: string;
    email: string;
    phone?: string;
}, operatorId: string): Promise<string> {
    // First try to find existing customer by email or phone
    const conditions = [];
    if (customerData.email) {
        conditions.push(eq(customers.email, customerData.email));
    }
    if (customerData.phone) {
        conditions.push(eq(customers.phone, customerData.phone));
    }

    if (conditions.length > 0) {
        const whereCondition = conditions.length === 1
            ? conditions[0]
            : conditions[0] || conditions[1];

        const [existingCustomer] = await db
            .select({ id: customers.id })
            .from(customers)
            .where(and(
                eq(customers.operatorId, operatorId),
                isNull(customers.deletedAt),
                whereCondition
            ))
            .limit(1);

        if (existingCustomer) {
            return existingCustomer.id;
        }
    }

    // Create new customer
    const customerId = crypto.randomUUID();
    const [firstName, ...lastNameParts] = customerData.name.split(' ');
    const lastName = lastNameParts.length > 0 ? lastNameParts.join(' ') : undefined;

    const customerInsertData: any = {
        id: customerId,
        operatorId,
        firstName,
        email: customerData.email,
        status: true,
        createdBy: "system",
        updatedBy: "system",
    };

    // Only add optional fields if they have values
    if (lastName) customerInsertData.lastName = lastName;
    if (customerData.phone) customerInsertData.phone = customerData.phone;

    await db.insert(customers).values(customerInsertData);

    return customerId;
}



// Helper function to validate journey type ID
async function validateJourneyTypeId(journeyTypeId: string | undefined, operatorId: string): Promise<string | null> {
    if (!journeyTypeId) {
        return null;
    }

    try {
        const [existingJourneyType] = await db
            .select({ id: journey.id })
            .from(journey)
            .where(and(
                eq(journey.operatorId, operatorId),
                eq(journey.id, journeyTypeId),
                isNull(journey.deletedAt)
            ))
            .limit(1);

        return existingJourneyType ? existingJourneyType.id : null;
    } catch (error) {
        return null;
    }
}



// Helper function to convert date from operator timezone to UTC
// FIXED: Previously this function incorrectly handled Date objects by treating them
// as if they were in the operator timezone, when Date objects are internally UTC.
// Now properly extracts date components and interprets them in the operator's timezone.
function convertDateToUtc(date: Date | string, operatorTimezone: string): Date {
    if (typeof date === 'string') {
        // Normalize the date string to ISO format (replace space with T)
        const normalizedDate = date.replace(' ', 'T');


        // Parse the date string as if it's in the operator's timezone
        const localDateTime = DateTime.fromISO(normalizedDate, { zone: operatorTimezone });

        if (!localDateTime.isValid) {
            throw new Error(`Invalid date string: ${date}`);
        }

        const utcDateTime = localDateTime.toUTC();
        return utcDateTime.toJSDate();
    } else {
        // Validate that the Date object is valid
        if (isNaN(date.getTime())) {
            throw new Error(`Invalid date object: ${date}`);
        }

        // Date objects are already in UTC internally
        // If we need to treat this Date as if it represents local time in operatorTimezone,
        // we need to extract the components and recreate it properly
        const year = date.getFullYear();
        const month = date.getMonth() + 1; // getMonth() returns 0-11
        const day = date.getDate();
        const hour = date.getHours();
        const minute = date.getMinutes();
        const second = date.getSeconds();
        const millisecond = date.getMilliseconds();

        // Create a DateTime from components in the operator's timezone
        const localDateTime = DateTime.fromObject({
            year,
            month,
            day,
            hour,
            minute,
            second,
            millisecond
        }, { zone: operatorTimezone });

        if (!localDateTime.isValid) {
            throw new Error(`Invalid date components from Date object: ${date}`);
        }

        const utcDateTime = localDateTime.toUTC();
        return utcDateTime.toJSDate();
    }
}

// Helper function to transform public address to internal format
function transformPublicAddress(publicAddress: z.infer<typeof publicAddressSchema>, operatorTimezone: string): AddressInput {
    // Get current date in operator timezone for defaults
    const now = DateTime.now().setZone(operatorTimezone);
    const defaultDate = now.toJSDate();

    // Convert dates if provided, otherwise use defaults
    const arrivalDate = publicAddress.arrivalDate
        ? convertDateToUtc(publicAddress.arrivalDate, operatorTimezone)
        : defaultDate;

    const departureDate = publicAddress.departureDate
        ? convertDateToUtc(publicAddress.departureDate, operatorTimezone)
        : defaultDate;

    return {
        name: publicAddress.name,
        firstLineAddress: publicAddress.firstLineAddress || "",
        secondLineAddress: publicAddress.secondLineAddress || "",
        country: publicAddress.country || "",
        county: publicAddress.county || "",
        postCode: publicAddress.postCode || "",
        latitude: publicAddress.latitude || "0",
        longitude: publicAddress.longitude || "0",
        passengers: publicAddress.passengers || 0,
        arrivalDate: arrivalDate,
        departureDate: departureDate,
    };
}



// Helper function to transform public journey to internal format
async function transformPublicJourney(publicJourney: z.infer<typeof publicJourneySchema>, operatorId: string, operatorTimezone: string): Promise<JourneyInput> {
    // Auto-derive isFlightEnabled from flightNumber
    const isFlightEnabled = !!publicJourney.flightNumber;

    return {
        return: publicJourney.return || false,
        name: publicJourney.name || "Journey",
        totalPrice: 0, // No movements, so total price is 0
        flightNumber: publicJourney.flightNumber || "",
        isFlightEnabled: isFlightEnabled,
        collection: transformPublicAddress(publicJourney.collection, operatorTimezone),
        destination: transformPublicAddress(publicJourney.destination, operatorTimezone),
        stops: publicJourney.stops?.map(stop => transformPublicAddress(stop, operatorTimezone)) || [],
        returnCollection: publicJourney.returnCollection ? transformPublicAddress(publicJourney.returnCollection, operatorTimezone) : undefined,
        returnDestination: publicJourney.returnDestination ? transformPublicAddress(publicJourney.returnDestination, operatorTimezone) : undefined,
        returnStops: publicJourney.returnStops?.map(stop => transformPublicAddress(stop, operatorTimezone)) || [],
        movements: [], // No movements
    };
}

// Helper function to transform public API data to internal format
async function transformPublicJobData(publicData: z.infer<typeof publicJobSchema>, operatorId: string): Promise<CreateJobInput> {
    try {
        // Get operator timezone for date conversion
        const operatorTimezone = await getOperatorTimezone(operatorId);

        // Find or create related entities with proper error handling
        const sourceId = await findOrCreateSource(operatorId);
        const customerId = await findOrCreateCustomer({
            name: publicData.customerName,
            email: publicData.customerEmail,
            phone: publicData.customerPhone,
        }, operatorId);

        // Validate provided IDs
        const vehicleClassId = await validateVehicleClassId(publicData.vehicleClassId, operatorId);
        const journeyTypeId = await validateJourneyTypeId(publicData.journeyTypeId, operatorId);
        const luggageTypeId = await validateLuggageTypeId(publicData.luggageTypeId, operatorId);

        // Transform journeys with timezone conversion
        const journeys = await Promise.all(publicData.journeys.map(j => transformPublicJourney(j, operatorId, operatorTimezone)));

        // Calculate total price
        const totalPrice = journeys.reduce((sum, journey) => sum + journey.totalPrice, 0);

        // Find the earliest departure date from all journey collections
        let earliestDepartureDate: Date | null = null;

        for (const journey of journeys) {
            if (journey.collection.departureDate) {
                if (!earliestDepartureDate || journey.collection.departureDate < earliestDepartureDate) {
                    earliestDepartureDate = journey.collection.departureDate;
                }
            }
        }

        // Use earliest departure date or current date as fallback
        const jobDateUtc = earliestDepartureDate || convertDateToUtc(new Date(), operatorTimezone);

        return {
            customerId,
            sourceId,
            customerReference: "",
            vehicleClassId: vehicleClassId || "", // Allow empty string if not provided or invalid
            quoteStatus: "New",
            bookingStatus: "New",
            jobDate: jobDateUtc, // Converted to UTC
            type: "Quote",
            totalPrice,
            journeyTypeId: journeyTypeId || "", // Allow empty string - truly optional
            luggageId: luggageTypeId || "", // Allow empty string - truly optional
            notes: publicData.notes,
            journeys,
        };
    } catch (error) {
        throw new Error(`Failed to transform job data: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

export async function POST(request: NextRequest) {
    const requestId = crypto.randomUUID();

    try {
        const body = await request.json();

        // Validate the public API payload
        const validatedData = publicJobSchema.parse(body);

        // Get the hashed operator ID from headers
        const hashedOperatorId = request.headers.get("x-operator-hash");

        if (!hashedOperatorId) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Missing operator hash",
                    message: "x-operator-hash header is required",
                    requestId,
                },
                { status: 401 }
            );
        }

        // Validate UUID format for the hash
        if (!isValidUuid(hashedOperatorId) && hashedOperatorId.length !== 16) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Invalid operator hash format",
                    message: "Operator hash must be a valid 16-character hash",
                    requestId,
                },
                { status: 401 }
            );
        }

        let operatorId: string;

        // First, try to find an operator by checking if the hash matches any operator ID
        const allOperators = await db
            .select({
                id: operator.id,
                name: operator.name,
            })
            .from(operator);

        // Find the operator whose ID hash matches the provided hash
        const matchingOperator = allOperators.find(op => {
            const operatorHash = createOperatorHash(op.id);
            return operatorHash === hashedOperatorId;
        });

        if (!matchingOperator) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Invalid operator hash",
                    message: "The provided operator hash is invalid or operator not found",
                    requestId,
                },
                { status: 401 }
            );
        }

        operatorId = matchingOperator.id;

        try {
            // Transform public API data to internal format
            const jobData = await transformPublicJobData(validatedData, operatorId);

            // Create the job using the server function
            const result = await createPublicJob(jobData, operatorId);

            if (!result.success) {
                return NextResponse.json(
                    {
                        success: false,
                        error: result.error,
                        message: "Failed to create job",
                        requestId,
                    },
                    { status: 400 }
                );
            }

            return NextResponse.json(
                {
                    success: true,
                    data: {
                        jobId: result.job.id,
                        prefix: result.job.prefix,
                        message: "Job created successfully",
                    },
                    requestId,
                },
                { status: 201 }
            );
        } catch (transformationError) {
            return NextResponse.json(
                {
                    success: false,
                    error: transformationError instanceof Error ? transformationError.message : "Unknown transformation error",
                    message: "Failed to process job data",
                    requestId,
                },
                { status: 400 }
            );
        }
    } catch (error) {

        if (error instanceof z.ZodError) {
            const validationErrors = error.errors.map(err =>
                `${err.path.join('.')}: ${err.message}`
            ).join(', ');

            return NextResponse.json(
                {
                    success: false,
                    error: "Validation failed",
                    message: validationErrors,
                    requestId,
                },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "An unexpected error occurred",
                message: "Failed to process request",
                requestId,
            },
            { status: 500 }
        );
    }
}

// Test endpoint for timezone conversion debugging
export async function GET(request: NextRequest) {
    const url = new URL(request.url);
    const testDate = url.searchParams.get('date');
    const timezone = url.searchParams.get('timezone') || 'Europe/London';

    if (testDate) {

        // Test the conversion
        const converted = convertDateToUtc(testDate, timezone);

        // Also test with Luxon directly for comparison
        const normalizedDate = testDate.replace(' ', 'T');
        const luxonLocal = DateTime.fromISO(normalizedDate, { zone: timezone });
        const luxonUtc = luxonLocal.toUTC();

        return NextResponse.json({
            input: testDate,
            timezone: timezone,

            // Our conversion result
            ourResult: {
                utcDate: converted.toISOString(),
                utcDateLocal: converted.toString()
            },

            // Direct Luxon comparison
            luxonDirect: {
                localParsed: luxonLocal.toISO(),
                localOffset: luxonLocal.offset,
                utcConverted: luxonUtc.toISO(),
                utcDate: luxonUtc.toJSDate().toISOString()
            },

            // Expected for January 2024 (GMT, no offset)
            expectedForJanuary: {
                description: "January 2024 is GMT (UTC+0), so no conversion needed",
                expectedOffset: 0,
                actualOffset: luxonLocal.offset
            }
        });
    }

    return NextResponse.json({
        message: "Add ?date=2024-01-15T06:00:00&timezone=Europe/London to test timezone conversion",
        examples: [
            "?date=2024-01-15T06:00:00&timezone=Europe/London (January - GMT)",
            "?date=2024-07-15T06:00:00&timezone=Europe/London (July - BST)"
        ]
    });
}

export async function PUT() {
    return NextResponse.json(
        {
            success: false,
            error: "Method not allowed",
            message: "PUT method is not supported for this endpoint",
        },
        { status: 405 }
    );
}

export async function DELETE() {
    return NextResponse.json(
        {
            success: false,
            error: "Method not allowed",
            message: "DELETE method is not supported for this endpoint",
        },
        { status: 405 }
    );
} 