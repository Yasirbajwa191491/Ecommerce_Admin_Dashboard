export type Business = {
    id: string;
    operatorId: string;
    name: string;
    phone: string;
    email: string;
    addressLine1: string;
    addressLine2: string | null;
    city: string | null;
    postcode: string | null;
    country: string;
    paymentTerms: boolean;
    groupedInvoice: boolean;
    status: boolean;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    quotes: number;
    invoices: number;
    bookings: number;
}