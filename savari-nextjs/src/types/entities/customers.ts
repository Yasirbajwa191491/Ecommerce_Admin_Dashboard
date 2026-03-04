export const CUSTOMER_STATUS = {
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
} as const;

export type CustomerStatus = typeof CUSTOMER_STATUS[keyof typeof CUSTOMER_STATUS];

export interface Customer {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    status: boolean;
    businessId: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    postcode: string;
    country: string;
}

import type { BaseSort } from '../shared/sort';

export type CustomerSortKey = keyof Customer;

export interface CustomerSort extends BaseSort<CustomerSortKey> { }

export interface Business {
    id: string;
    name: string;
    phone: string;
    email: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    postcode: string;
    country: string;
    paymentTerms: "Yes" | "No";
    status: typeof CUSTOMER_STATUS[keyof typeof CUSTOMER_STATUS];
    quotes: number;
    invoices: number;
    bookings: number;
    customers: number;
} 