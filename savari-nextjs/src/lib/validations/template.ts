import { z } from "zod";
import { viaTypes } from "../../db/schema/jobs-schema";
import { daysOfWeek } from "../../db/schema/scheduler-schema";

// Template address validation schema (following jobs pattern)
export const templateAddressSchema = z.object({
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
    passengers: z.coerce.number().min(0, "Number of passengers must be 0 or more"),
});

// Template movement validation schema (following jobs pattern)
export const templateMovementSchema = z.object({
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

// Template journey validation schema (following jobs pattern)
export const templateJourneySchema = z.object({
    id: z.number().optional(), // For updates
    name: z.string().min(1, "Name is required"),
    return: z.boolean(),
    distance: z.string().optional(),
    time: z.string().optional(),
    totalPrice: z.number().default(0),
    flightNumber: z.string().optional(),
    isFlightEnabled: z.boolean().optional(),
    // Following jobs pattern for addresses
    collection: templateAddressSchema,
    destination: templateAddressSchema,
    stops: z.array(templateAddressSchema).optional(),
    returnCollection: templateAddressSchema.optional(),
    returnDestination: templateAddressSchema.optional(),
    returnStops: z.array(templateAddressSchema).optional(),
    // Template-specific field
    recurringOffDays: z.array(z.enum(daysOfWeek)).optional().nullable(),
    movements: z.array(templateMovementSchema).min(1, "At least one movement is required"),
});

// Base template validation schema
export const templateSchema = z.object({
    id: z.number().optional(),
    name: z.string().min(1, "Template name is required").max(255, "Template name must be less than 255 characters"),
    customerId: z.string().min(1, "Customer ID is required"),
    operatorId: z.string().min(1, "Operator ID is required"),
    notes: z.string().optional().nullable(),
    // Nullable fields (different from jobs)
    sourceId: z.string().optional().nullable(),
    vehicleClassId: z.string().optional().nullable(),
    luggageId: z.string().optional().nullable(),
    journeyTypeId: z.string().optional().nullable(),
    journeys: z.array(templateJourneySchema),
});

// Template scheduler validation schema
export const templateSchedulerSchema = z.object({
    templateId: z.number().positive("Template ID is required"),
    schedulerId: z.number().positive("Scheduler ID is required"),
});

// Template via validation schema (following jobs pattern)
export const templateViaSchema = z.object({
    journeyId: z.number().positive("Journey ID is required"),
    addressId: z.number().positive("Address ID is required"),
    type: z.enum(viaTypes),
});

// Template driver movement validation schema
export const templateDriverMovementSchema = z.object({
    movementId: z.number().positive("Movement ID is required"),
    driverId: z.string().min(1, "Driver ID is required"),
    notes: z.string().optional().nullable(),
});

// Create schemas
export const createTemplateSchema = templateSchema;
export const createTemplateSchedulerSchema = templateSchedulerSchema;
export const createTemplateJourneySchema = templateJourneySchema.omit({ id: true });
export const createTemplateAddressSchema = templateAddressSchema.omit({ id: true });
export const createTemplateMovementSchema = templateMovementSchema.omit({ id: true });
export const createTemplateViaSchema = templateViaSchema;
export const createTemplateDriverMovementSchema = templateDriverMovementSchema;

// Update schemas
export const updateTemplateSchema = templateSchema.partial().extend({
    id: z.number().positive(),
});

export const updateTemplateSchedulerSchema = templateSchedulerSchema.partial().extend({
    id: z.number().positive(),
});

export const updateTemplateJourneySchema = templateJourneySchema.partial().extend({
    id: z.number().positive(),
});

export const updateTemplateAddressSchema = templateAddressSchema.partial().extend({
    id: z.number().positive(),
});

export const updateTemplateMovementSchema = templateMovementSchema.partial().extend({
    id: z.number().positive(),
});

export const updateTemplateViaSchema = templateViaSchema.partial().extend({
    id: z.number().positive(),
});

export const updateTemplateDriverMovementSchema = templateDriverMovementSchema.partial().extend({
    id: z.number().positive(),
});

// Bulk operations schemas
export const bulkCreateTemplateJourneysSchema = z.object({
    templateId: z.number().positive("Template ID is required"),
    journeys: z.array(templateJourneySchema.omit({ id: true })).min(1, "At least one journey is required"),
});

export const bulkCreateTemplateMovementsSchema = z.object({
    journeyId: z.number().positive("Journey ID is required"),
    movements: z.array(templateMovementSchema.omit({ id: true })).min(1, "At least one movement is required"),
});

// Complex validation schemas
export const createTemplateWithJourneysSchema = z.object({
    template: createTemplateSchema.omit({ journeys: true }),
    journeys: z.array(templateJourneySchema.omit({ id: true })).optional(),
    schedulerIds: z.array(z.number().positive()).optional(),
});

// Types
export type CreateTemplateInput = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;
export type CreateTemplateSchedulerInput = z.infer<typeof createTemplateSchedulerSchema>;
export type UpdateTemplateSchedulerInput = z.infer<typeof updateTemplateSchedulerSchema>;
export type CreateTemplateAddressInput = z.infer<typeof createTemplateAddressSchema>;
export type UpdateTemplateAddressInput = z.infer<typeof updateTemplateAddressSchema>;
export type CreateTemplateJourneyInput = z.infer<typeof createTemplateJourneySchema>;
export type UpdateTemplateJourneyInput = z.infer<typeof updateTemplateJourneySchema>;
export type CreateTemplateViaInput = z.infer<typeof createTemplateViaSchema>;
export type UpdateTemplateViaInput = z.infer<typeof updateTemplateViaSchema>;
export type CreateTemplateMovementInput = z.infer<typeof createTemplateMovementSchema>;
export type UpdateTemplateMovementInput = z.infer<typeof updateTemplateMovementSchema>;
export type CreateTemplateDriverMovementInput = z.infer<typeof createTemplateDriverMovementSchema>;
export type UpdateTemplateDriverMovementInput = z.infer<typeof updateTemplateDriverMovementSchema>;
export type BulkCreateTemplateJourneysInput = z.infer<typeof bulkCreateTemplateJourneysSchema>;
export type BulkCreateTemplateMovementsInput = z.infer<typeof bulkCreateTemplateMovementsSchema>;
export type CreateTemplateWithJourneysInput = z.infer<typeof createTemplateWithJourneysSchema>;

// Additional types following jobs pattern
export type TemplateAddressInput = z.infer<typeof templateAddressSchema>;
export type TemplateJourneyInput = z.infer<typeof templateJourneySchema>;
export type TemplateMovementInput = z.infer<typeof templateMovementSchema>;

// Type for complete template with all related data (following jobs pattern)
export interface TransformedTemplate {
    id: number;
    name: string;
    customerId: string;
    operatorId: string;
    notes?: string | null;
    sourceId?: string | null;
    vehicleClassId?: string | null;
    luggageId?: string | null;
    journeyTypeId?: string | null;
    createdAt: Date;
    updatedAt: Date;
    customer: {
        id: string;
        firstName: string;
        lastName: string | null;
        email: string | null;
        phone: string | null;
    } | null;
    operator: {
        id: string;
        name: string;
    } | null;
    journeys: Array<{
        id?: number;
        return: boolean;
        distance?: string;
        time?: string;
        name: string;
        totalPrice: number;
        flightNumber?: string;
        isFlightEnabled?: boolean;
        recurringOffDays?: string[] | null;
        collection: TemplateAddressInput | null;
        destination: TemplateAddressInput | null;
        stops: TemplateAddressInput[];
        returnCollection: TemplateAddressInput | null;
        returnDestination: TemplateAddressInput | null;
        returnStops: TemplateAddressInput[];
        movements: Array<TemplateMovementInput & { id?: number }>;
    }>;
    schedulers?: Array<{
        id: number;
        name: string;
        active: boolean;
    }>;
}

// Helper validation functions
export const validateTemplateHasRequiredRelations = (template: any): boolean => {
    return !!(template.customerId && template.operatorId);
};

export const validateJourneyAddresses = (journey: any): boolean => {
    // At least collection or destination address should be provided
    return !!(journey.collection || journey.destination);
};

export const validateMovementPricing = (movement: any): boolean => {
    // Total price should be price + vat calculation
    return movement.totalPrice >= movement.price;
};

// Business validation functions (following jobs pattern)
export function validateTemplateJourney(
    journey: TemplateJourneyInput
): { valid: boolean; error?: string } {
    if (journey.isFlightEnabled && !journey.flightNumber) {
        return {
            valid: false,
            error: "Flight number is required when flight is enabled"
        };
    }
    return { valid: true };
}

export function validateTemplateSchedulerAssignment(
    templateId: number,
    schedulerIds: number[]
): { valid: boolean; error?: string } {
    if (schedulerIds.length === 0) {
        return {
            valid: false,
            error: "At least one scheduler must be assigned to the template"
        };
    }
    return { valid: true };
}

// Default values for template creation (following jobs pattern)
import { createNewAddress } from "~/constants/jobs";

export const createTemplateDefaultValue = {
    name: "",
    customerId: "",
    operatorId: "",
    notes: "",
    sourceId: null,
    vehicleClassId: null,
    luggageId: null,
    journeyTypeId: null,
    journeys: [
        {
            return: false,
            flightNumber: "",
            isFlightEnabled: false,
            name: "Journey 1",
            totalPrice: 0,
            recurringOffDays: null,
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
};