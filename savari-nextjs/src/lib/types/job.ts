
export type QuoteStatus = "new" | "open" | "declined" | "accepted" | "expired";

export interface Quote {
    id: string;
    quoteNumber: string;
    customerId: string;
    customerName: string;
    customerEmail?: string;
    customerPhone?: string;
    amount: number;
    currency: string;
    status: QuoteStatus;
    createdAt: Date | string;
    updatedAt: Date | string;
    expiryDate?: Date | string;
    journeyType: string;
    collectionAddress: {
        line1: string;
        line2?: string;
        city: string;
        postcode: string;
        country: string;
    };
    destinationAddress: {
        line1: string;
        line2?: string;
        city: string;
        postcode: string;
        country: string;
    };
    items?: Array<{
        description: string;
        quantity: number;
        volume?: number;
        weight?: number;
        value?: number;
    }>;
    services?: Array<{
        name: string;
        description?: string;
        price: number;
    }>;
    notes?: string;
    terms?: string;
}

export interface QuoteSummary {
    id: string;
    quoteNumber: string;
    customerName: string;
    amount: number;
    status: QuoteStatus;
    createdAt: Date | string;
    journeyType: string;
    collection: string;
    destination: string;
}

export type CreateQuoteData = Omit<
    Quote,
    "id" | "quoteNumber" | "createdAt" | "updatedAt" | "status"
> & {
    status?: QuoteStatus;
};

export type UpdateQuoteData = Partial<CreateQuoteData>;