import type { SettingsData } from "~/lib/validations/operator-settings";
import type { BaseSort } from "../shared/sort";

// Status Constants
export const INVOICE_STATUS = {
    ALL: 'All',
    UNPAID: 'Unpaid',
    PAID: 'Paid',
    PART_PAID: 'Part Paid',
    PARTIALLY_PAID: 'Partially Paid',
    OVERPAID: 'Overpaid',
    VOIDED: 'Voided',
    OVERDUE: 'Overdue',
    DEPOSIT_OVERDUE: 'Deposit Overdue',
    CREDIT: 'Credit',
} as const;

// Legacy keys (STANDARD, DEPOSIT, FINAL) are kept as aliases to avoid breaking
// older runtime checks that may still reference them. They currently map to
// the "Single" value because the application only distinguishes between
// "Single" and "Bulk" invoice types in persistence-layer constraints. If
// separate semantics are required in the future, introduce dedicated values
// and update the database enum accordingly.
export const INVOICE_TYPE = {
    // 🗓 Current invoice types
    SINGLE: 'Single',
    BULK: 'Bulk',
} as const;

// Type Aliases
export type InvoiceStatus = typeof INVOICE_STATUS[keyof typeof INVOICE_STATUS];
export type InvoiceType = typeof INVOICE_TYPE[keyof typeof INVOICE_TYPE];

// UI Types for Invoice Table
export interface InvoiceTableItem {
    vat: any;
    jobId: string;
    description: string;
    dateTime: string;
    nominalCode: string;
    nominalCodeDisplay?: string; // Add this field for PDF display
    qty: number;
    price: number;
    vatPercent: number;
    total: number;
}

export interface InvoiceTableProps {
    items: InvoiceTableItem[];
    onItemsChange?: (items: InvoiceTableItem[], isUserChange?: boolean) => void;
}

// UI Types for Invoice Card
export interface InvoiceCardData {
    customerId?: string;
    customerName: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    businessName?: string;
    invoiceNumber?: string;
    invoiceDate: string | Date;
    dueDate: string | Date;
    depositRequired: boolean;
    depositDueDate?: string | Date;
    poNumber?: string;
    notes?: string;
    contactName?: string;
    phoneNumber?: string;
    registrationNumber?: string;
    vatNumber?: string;
    address?: string;
    logoSrc?: string;
}

export interface InvoiceCardProps {
    invoiceData: InvoiceCardData;
    operatorData?: SettingsData;
    showOnlyLogo?: boolean;
}

// UI Types for Invoice Form
export interface InvoiceFormData {
    customerId?: string;
    customerName: string;
    businessName?: string;
    invoiceDate: Date; // Change from string | Date to just Date
    dueDate: Date; // Change from string | Date to just Date
    depositRequired: boolean;
    depositDueDate?: Date; // Change from string | Date to just Date
    poNumber?: string;
    notes?: string;
    items?: Array<{
        jobId: number;
        description: string;
        quantity: number;
        unitCost: number;
        vat: number;
        vatType?: string;
    }>;
}

export interface InvoiceFormProps {
    defaultValues?: Partial<InvoiceFormData>;
    onSubmit?: (data: InvoiceFormData) => void;
    readOnly?: boolean;
    loading?: boolean;
    businessData?: {
        id: string;
        name: string;
        paymentTerms: boolean;
        email?: string;
        phone?: string;
        addressLine1?: string;
        addressLine2?: string;
        city?: string;
        postcode?: string;
        country?: string;
        // ... other business fields
    };
    journeys?: Array<{
        id: string;
        jobId: number;
        collectionAddress?: {
            departureDate: string | Date;
            // ... other collection address fields
        };
        // ... other journey fields
    }>;
    customerData?: {
        id?: string;
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
        businessId?: string;
        addressLine1?: string;
        addressLine2?: string;
        city?: string;
        postcode?: string;
        country?: string;
        notes?: string;
        status?: boolean;
    };
}

// UI Type for Invoice Totals
export type InvoiceTotalType = 'normal' | 'vat' | 'total' | 'deposit' | 'deposit-due' | 'final-total' | 'payment' | 'refund' | 'outstanding' | 'overpaid' | 'due';

export interface InvoiceTotal {
    label: string;
    amount: number;
    type: InvoiceTotalType;
    dueDate?: string | React.ReactNode;
    modeOfPayment?: string;
    paymentDate?: string;
    notes?: string;
    reason?: string;
}

// Base Entity Types
export interface Invoice {
    id: number;
    operatorId: string;
    customerId: string;
    invoiceDate?: Date;
    dueDate?: Date;
    purchaseOrderNumber?: string;
    invoiceNumber: string;
    type: InvoiceType;
    totalAmount: number;
    dueAmount: number;
    paidAmount: number;
    requiredDeposit: boolean;
    notes?: string;
    terms?: string;
    status: InvoiceStatus;
    createdAt: Date;
    updatedAt: Date;
}

export interface InvoiceItem {
    id: number;
    invoiceId: number;
    jobId: number;
    nominalCodeId?: string;
    description?: string;
    quantity: number;
    unitCost: number;
    taxAmount: number;
    vat: string;
    vatType?: string;
    totalAmount: number;
    createdAt: Date;
    updatedAt: Date;
}

// Extended Types with Relations
export interface InvoiceWithDetails extends Invoice {
    customer: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        phone: string;
    };
    invoiceItems: InvoiceItemWithJob[];
}

export interface InvoiceItemWithJob extends InvoiceItem {
    job: {
        id: number;
        prefix: string;
        type: string;
        customerReference?: string;
        jobDate: number;
        totalAmount: number;
    };
    nominalCode?: {
        id: string;
        title: string;
        nominalNumber: number;
        vat: string;
    };
}

// List Item Types for Tables
export interface InvoiceListItem {
    id: number | string;
    prefix?: string;
    customerId: string;
    customerName?: string;
    customerEmail?: string;
    customer?: {
        firstName: string;
        lastName: string;
        email: string;
    };
    invoiceDate?: number | string;
    createdAt: Date | string;
    dueDate?: Date | string;
    purchaseOrderNumber?: string;
    poNumber?: string;
    paymentMethod?: string;
    totalAmount?: number;
    totalPrice?: number;
    dueAmount?: number;
    paidAmount?: number;
    status?: InvoiceStatus;
    invoiceStatus?: string;
    itemCount?: number;
}

// Form Types
export interface CreateInvoiceForm {
    customerId: string;
    invoiceDate?: Date;
    dueDate?: Date;
    purchaseOrderNumber?: string;
    invoiceNumber: string;
    type?: InvoiceType;
    notes?: string;
    terms?: string;
    requiredDeposit?: boolean;
    status?: InvoiceStatus;
    jobIds: number[]; // Jobs to include in invoice
}

export interface CreateInvoiceItemForm {
    jobId: number;
    nominalCodeId?: string;
    description?: string;
    quantity: number;
    unitCost: number;
    taxAmount?: number;
    vat?: number;
    vatType?: string;
    totalAmount?: number;
}

export interface UpdateInvoiceForm {
    customerId?: string;
    invoiceDate?: Date;
    dueDate?: Date;
    purchaseOrderNumber?: string;
    invoiceNumber?: string;
    type?: InvoiceType;
    notes?: string;
    terms?: string;
    requiredDeposit?: boolean;
    status?: InvoiceStatus;
    totalAmount?: number;
    dueAmount?: number;
    paidAmount?: number;
}

// Filter and Sort Types
export type InvoiceSortKey = 'id' | 'customerId' | 'status' | 'type' | 'invoiceDate' | 'dueDate' | 'totalAmount' | 'dueAmount' | 'requiredDeposit' | 'createdAt';

export interface InvoiceSort extends BaseSort<InvoiceSortKey> { }

export interface InvoiceFilters {
    status?: InvoiceStatus;
    type?: InvoiceType;
    customerId?: string;
    dateFrom?: Date;
    dateTo?: Date;
    minAmount?: number;
    maxAmount?: number;
    search?: string;
    requiredDeposit?: boolean;
}

// API Response Types
export interface InvoicesResponse {
    data: InvoiceListItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface InvoiceDetailsResponse {
    invoice: InvoiceWithDetails;
} 