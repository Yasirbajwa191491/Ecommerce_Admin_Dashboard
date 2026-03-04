// 
import { z } from "zod";


const addressSchema = z.object({
    feedName: z.string(),
    icon: z.string(),
    name: z.string().min(1, 'name is required'),
    firstLineAddress: z.string().min(1, "firstLineAddress is required"),
    date: z.date().refine((val): val is Date => val !== undefined, { message: "Date is required", }),
    arrivalDate: z.date().refine((val): val is Date => val !== undefined, { message: "Date is required", }),
    departureDate: z.date().refine((val): val is Date => val !== undefined, { message: "Date is required", }),
    time: z.string().min(1, "Time is required"),
    country: z.string().min(1, "Country is required"),
    secondLineAddress: z.string(),
    county: z.string().min(1, "County is required"),
    postCode: z.string().min(1, "PostCode is required"),
    latitude: z.string().min(1, "Latitude is required"),
    longitude: z.string().min(1, "Longitude is required"),
    passengers: z.number().optional().default(0),

});

const movementSchema = z.object({
    vehicleType: z.string().min(1, "Vehicle type is required"),
    vehiclePrice: z.string().min(1, "Vehicle price is required").refine((val) => {
        const num = parseFloat(val);
        return !isNaN(num) && num > 0;
    }, "Please enter a valid price greater than 0"),
    vat: z.string().min(1, "VAT % is required").refine((val) => {
        const num = parseFloat(val);
        return !isNaN(num) && num >= 0 && num <= 100;
    }, "Please enter a valid VAT percentage between 0 and 100"),
    totalVatPrice: z.string().default("0"),
    totalPrice: z.string().default("0"),

    // vehicleClass: z.string(),
    // passengers: z.string(),
    // NumberOfdrivers: z.string(),
    // NumberOfPersonalAssistant: z.string(),
    // luggage: z.string(),
    // features: z.string(),
})

const journeySchema = z.object({
    return: z.boolean(),
    distance: z.string().optional(),
    time: z.string().optional(),
    name: z.string().min(1, "Name is required"),
    // start: addressSchema,
    flightNumber: z.string().optional(),
    isFlightEnabled: z.boolean(),
    collection: addressSchema,
    destination: addressSchema,
    stops: z.array(addressSchema).optional(),
    returnCollection: addressSchema.optional(),
    returnDestination: addressSchema.optional(),
    returnStops: z.array(addressSchema).optional(),
    // finish: addressSchema,
    movements: z.array(movementSchema).optional(),
});

const FormSchema = z.object({
    customerId: z.string().min(1, "Customer is required"),
    source: z.string().min(1, "Source is required"),
    customerReference: z.string().optional(),
    journeyType: z.string().min(1, 'Journey Type is required'),
    vehicleClassId: z.string().min(1, 'Vehicle Class is required'),
    luggageId: z.string().min(1, 'Luggage is required'),
    notes: z.string().optional(),
    movements: z.array(movementSchema),
});

export type CreateQuoteFormType = z.infer<typeof FormSchema>;

export { addressSchema, FormSchema, journeySchema, movementSchema };

