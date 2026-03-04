import { z } from "zod";
import { isValidDateString, parseDate } from "~/lib/utils/dateTimeTZ";
import { INVOICE_STATUS, INVOICE_TYPE } from "~/types/entities/invoices";

export const invoiceStatusSchema = z.enum(['Unpaid', 'Paid', 'Part Paid', 'Overpaid', 'Voided']);
export const invoiceTypeSchema = z.enum(['Single', 'Bulk']);
export const paymentTypeSchema = z.enum(['Cash', 'Card', 'Cheque', 'Bank Transfer']);

// Safe date validation schema - fixed to handle parsing errors gracefully
const safeDateSchema = z.union([
    z.date(),
    z.string().refine((str) => {
        if (!isValidDateString(str)) {
            return false;
        }
        // Also check if parsing succeeds
        const parsed = parseDate(str);
        return parsed !== null;
    }, {
        message: "Invalid date format. Please use ISO date format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss)"
    }).transform((str) => {
        const parsed = parseDate(str);
        // Since we validated in refine, this should never be null
        return parsed!;
    })
]);

export const createInvoiceSchema = z.object({
    customerId: z.string().uuid("Customer ID must be a valid UUID"),
    // Removed redundant top-level jobId to eliminate ambiguity - each item has its own jobId
    invoiceDate: safeDateSchema.default(() => new Date()), // Default to current date if not provided
    dueDate: safeDateSchema.optional(),
    purchaseOrderNumber: z.string().optional(),
    status: invoiceStatusSchema.default('Unpaid'),
    type: invoiceTypeSchema.default('Single'),
    terms: z.string().optional(),
    notes: z.string().optional(),
    requiredDeposit: z.boolean().default(false),
    depositDueDate: safeDateSchema.optional(),
    items: z.array(z.object({
        jobId: z.number().positive("Job ID must be a positive number"),
        description: z.string().min(1, "Description is required"),
        quantity: z.number().min(1, "Quantity must be at least 1"),
        unitCost: z.number().min(0, "Unit cost must be at least 0"),
        vat: z.number().min(0).max(100, "VAT must be between 0 and 100").default(0),
        vatType: z.string().optional(),
        nominalCodeId: z.string().optional(),
    })).min(1, "At least one item is required"),
    payments: z.array(z.object({
        amount: z.number().min(0, 'Amount must be non-negative'),
        paymentDate: safeDateSchema.default(() => new Date()), // Default to current date if not provided
        paymentType: paymentTypeSchema,
        notes: z.string().optional(),
    })).optional(),
});

export const createInvoiceItemSchema = z.object({
    jobId: z.number().positive("Job ID must be positive"),
    nominalCodeId: z.string().optional(),
    description: z.string().optional(),
    quantity: z.number().min(0, "Quantity must be non-negative").default(0),
    unitCost: z.number().min(0, "Unit cost must be non-negative").default(0),
    taxAmount: z.number().min(0, "Tax amount must be non-negative").default(0),
    vat: z.number().min(0).max(100, "VAT must be between 0 and 100").default(0),
    vatType: z.string().optional(),
    totalAmount: z.number().min(0, "Total amount must be non-negative").default(0),
});

export const updateInvoiceSchema = z.object({
    customerId: z.string().min(1, "Customer ID is required").optional(),
    // Customer information fields
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().email("Invalid email format").optional(),
    phone: z.string().optional(),
    invoiceDate: safeDateSchema.optional(),
    dueDate: safeDateSchema.optional(),
    purchaseOrderNumber: z.string().optional(),
    type: z.enum([INVOICE_TYPE.SINGLE, INVOICE_TYPE.BULK]).optional(),
    notes: z.string().optional(),
    terms: z.string().optional(),
    requiredDeposit: z.boolean().optional(),
    depositDueDate: safeDateSchema.optional(),
    status: z.enum([
        INVOICE_STATUS.UNPAID,
        INVOICE_STATUS.PAID,
        INVOICE_STATUS.PART_PAID,
        INVOICE_STATUS.OVERPAID,
        INVOICE_STATUS.VOIDED,
    ]).optional(),
    items: z.array(z.object({
        jobId: z.number().positive("Job ID must be a positive number"),
        description: z.string().min(1, "Description is required"),
        quantity: z.number().min(1, "Quantity must be at least 1"),
        unitCost: z.number().min(0, "Unit cost must be at least 0"),
        vat: z.number().min(0).max(100, "VAT must be between 0 and 100").default(0),
        vatType: z.string().optional(),
        nominalCodeId: z.string().optional(),
    })).optional(),
    payments: z.array(z.object({
        amount: z.number().min(0, 'Amount must be non-negative'),
        paymentDate: safeDateSchema.default(() => new Date()), // Default to current date if not provided
        paymentType: paymentTypeSchema,
        notes: z.string().optional(),
    })).optional(),
    refunds: z.array(z.object({
        amount: z.number().max(0, 'Refund amount must be negative or zero'),
        paymentDate: safeDateSchema.default(() => new Date()), // Default to current date if not provided
        paymentType: paymentTypeSchema, // Allow any payment method for refunds
        notes: z.string().optional(),
    })).optional(),
    updateBookingStatus: z.boolean().optional(),
    newBookingStatus: z.enum(["New", "Provisional", "Confirmed", "Cancelled"]).optional(),
});

export const createDriverMovementSchema = z.object({
    movementId: z.number().positive("Movement ID must be positive"),
    driverId: z.string().min(1, "Driver ID is required"),
});

// Filter schemas
export const invoiceFiltersSchema = z.object({
    status: z.enum([
        INVOICE_STATUS.UNPAID,
        INVOICE_STATUS.PAID,
        INVOICE_STATUS.PART_PAID,
        INVOICE_STATUS.OVERPAID,
        INVOICE_STATUS.VOIDED,
    ]).optional(),
    type: z.enum([INVOICE_TYPE.SINGLE, INVOICE_TYPE.BULK]).optional(),
    customerId: z.string().optional(),
    dateFrom: safeDateSchema.optional(),
    dateTo: safeDateSchema.optional(),
    minAmount: z.number().min(0).optional(),
    maxAmount: z.number().min(0).optional(),
    search: z.string().optional(),
    requiredDeposit: z.boolean().optional(),
});

// Business constraint validation functions  
export const createInvoiceForJobSchema = z.object({
    jobId: z.number().positive("Job ID must be a positive number"),
    operatorId: z.string().uuid("Operator ID must be a valid UUID"),
    type: invoiceTypeSchema.default('Single'),
});

export function canAssignDriverToMovement(jobType: string, bookingStatus: string): boolean {
    return jobType === 'Booking' && bookingStatus === 'Confirmed';
}

// Define the return type for validateJobForInvoice
interface JobValidationResult {
    canCreate: boolean;
    reason?: string;
}

// Job can only create invoice if it's a booking with provisional or confirmed status
export const validateJobForInvoice = (job: any): JobValidationResult => {
    // Validate job parameter exists and has required properties
    if (!job || typeof job !== 'object') {
        return { canCreate: false, reason: 'Invalid job data provided' };
    }

    if (!job.type) {
        return { canCreate: false, reason: 'Job type is required' };
    }

    if (job.type !== 'Booking') {
        return { canCreate: false, reason: 'Only booking jobs can create invoices' };
    }

    if (!job.bookingStatus) {
        return { canCreate: false, reason: 'Job booking status is required' };
    }

    if (!['Provisional', 'Confirmed'].includes(job.bookingStatus)) {
        return { canCreate: false, reason: 'Job must have provisional or confirmed status' };
    }

    return { canCreate: true };
};

export function validateDriverMovementAssignment(
    job: { type: string; bookingStatus: string },
    movement: { id: number }
): { valid: boolean; error?: string } {
    if (job.type !== 'Booking') {
        return {
            valid: false,
            error: 'Drivers can only be assigned to Booking type jobs'
        };
    }

    if (job.bookingStatus !== 'Confirmed') {
        return {
            valid: false,
            error: 'Drivers can only be assigned to movements with Confirmed booking status'
        };
    }

    return { valid: true };
}

// Types for validation
export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
export type CreateInvoiceItemInput = z.infer<typeof createInvoiceItemSchema>;
export type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;
export type CreateDriverMovementInput = z.infer<typeof createDriverMovementSchema>;
export type InvoiceFiltersInput = z.infer<typeof invoiceFiltersSchema>;
export type CreateInvoiceForJobInput = z.infer<typeof createInvoiceForJobSchema>;
