import { relations } from "drizzle-orm";
import {
    bigint,
    boolean,
    index,
    integer,
    numeric,
    pgTable,
    serial,
    text,
    timestamp
} from "drizzle-orm/pg-core";
import { authSchema } from "./auth-schema";
import { customers } from "./customer-schema";
import { jobs } from "./jobs-schema";
import { nominalCodes } from "./nominal-code";

// Invoice status enum
// FIXED: Removed deprecated "Credit" status - credit businesses use normal payment-based statuses
export const invoiceStatuses = ["Unpaid", "Paid", "Part Paid", "Overpaid", "Voided"] as const;
export type InvoiceStatus = (typeof invoiceStatuses)[number];

// Invoice type enum
export const invoiceTypes = ["Single", "Bulk"] as const;
export type InvoiceType = (typeof invoiceTypes)[number];

// 🧾 INVOICES TABLE
export const invoices = pgTable("invoices", {
    id: serial("id").primaryKey(),
    operatorId: text("operator_id").notNull().references(() => authSchema.operator.id, { onDelete: "cascade" }),
    customerId: text("customer_id").notNull().references(() => customers.id, { onDelete: "cascade" }),
    invoiceDate: timestamp("invoice_date", { withTimezone: true, mode: "date" }),
    dueDate: timestamp("due_date", { withTimezone: true, mode: "date" }),
    purchaseOrderNumber: text("purchase_order_number"),
    invoiceNumber: text("invoice_number").notNull(),
    type: text("type", { enum: invoiceTypes }).notNull().default("Single"),
    totalAmount: bigint("total_amount", { mode: "number" }).notNull().default(0),
    dueAmount: bigint("due_amount", { mode: "number" }).notNull().default(0),
    paidAmount: bigint("paid_amount", { mode: "number" }).notNull().default(0),
    requiredDeposit: boolean("required_deposit").notNull().default(false),
    depositDueDate: timestamp("deposit_due_date", { withTimezone: true, mode: "date" }),
    notes: text("notes"),
    terms: text("terms"),
    status: text("status", { enum: invoiceStatuses }).notNull().default("Unpaid"),
    sentAt: timestamp("sent_at", { withTimezone: true, mode: "date" }),
    deletedAt: timestamp("deleted_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
    operatorIdIdx: index("invoices_operator_id_idx").on(table.operatorId),
    customerIdIdx: index("invoices_customer_id_idx").on(table.customerId),
    statusIdx: index("invoices_status_idx").on(table.status),
    typeIdx: index("invoices_type_idx").on(table.type),
    invoiceDateIdx: index("invoices_invoice_date_idx").on(table.invoiceDate),
    totalAmountIdx: index("invoices_total_amount_idx").on(table.totalAmount),
    requiredDepositIdx: index("invoices_required_deposit_idx").on(table.requiredDeposit),
    deletedAtIdx: index("invoices_deleted_at_idx").on(table.deletedAt),
    createdAtIdx: index("invoices_created_at_idx").on(table.createdAt),
}));

// 📋 INVOICE ITEMS TABLE
export const invoiceItems = pgTable("invoice_items", {
    id: serial("id").primaryKey(),
    invoiceId: integer("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
    jobId: integer("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
    nominalCodeId: text("nominal_code_id").references(() => nominalCodes.id),
    description: text("description"),
    quantity: integer("quantity").notNull().default(0),
    unitCost: bigint("unit_cost", { mode: "number" }).notNull().default(0),
    taxAmount: bigint("tax_amount", { mode: "number" }).notNull().default(0),
    vat: numeric("vat").notNull().default("0"), // 0, 5, 20 possible values
    vatType: text("vat_type"),
    totalAmount: bigint("total_amount", { mode: "number" }).notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow().notNull(),
}, (table) => ({
    // Performance indexes
}));

// 🔗 DRIZZLE RELATIONS
export const invoicesRelations = relations(invoices, ({ one, many }) => ({
    operator: one(authSchema.operator, {
        fields: [invoices.operatorId],
        references: [authSchema.operator.id],
    }),
    customer: one(customers, {
        fields: [invoices.customerId],
        references: [customers.id],
    }),
    invoiceItems: many(invoiceItems),
}));

export const invoiceItemsRelations = relations(invoiceItems, ({ one }) => ({
    invoice: one(invoices, {
        fields: [invoiceItems.invoiceId],
        references: [invoices.id],
    }),
    job: one(jobs, {
        fields: [invoiceItems.jobId],
        references: [jobs.id],
    }),
    nominalCode: one(nominalCodes, {
        fields: [invoiceItems.nominalCodeId],
        references: [nominalCodes.id],
    }),
}));

// Helper functions for invoice validation
export function canCreateInvoiceForJob(jobType: string, bookingStatus: string): boolean {
    return jobType === 'Booking' && (bookingStatus === 'Provisional' || bookingStatus === 'Confirmed');
}

export function canAssignDriverToMovement(jobType: string, bookingStatus: string): boolean {
    return jobType === 'Booking' && bookingStatus === 'Confirmed';
}

export const invoiceSchema = {
    invoices,
    invoiceItems,
    // Relations
    invoicesRelations,
    invoiceItemsRelations,
    // Helper functions
    canCreateInvoiceForJob,
    canAssignDriverToMovement,
    // Constants
    invoiceStatuses,
    invoiceTypes,
}; 