// Status Constants
export const QUOTE_STATUS = {
    NEW: 'New',
    OPEN: 'Open',
    DECLINED: 'Declined',
} as const;

export const BOOKING_STATUS = {
    NEW: 'New',
    PROVISIONAL: 'Provisional',
    CONFIRMED: 'Confirmed',
    CANCELLED: 'Cancelled',
} as const;

export const JOB_TYPE = {
    QUOTE: 'Quote',
    BOOKING: 'Booking',
} as const;

export const VIA_TYPE = {
    PICKUP: 'pickup',
    DROPOFF: 'dropoff',
} as const;

// Type Aliases
export type QuoteStatus = typeof QUOTE_STATUS[keyof typeof QUOTE_STATUS];
export type BookingStatus = typeof BOOKING_STATUS[keyof typeof BOOKING_STATUS];
export type JobType = typeof JOB_TYPE[keyof typeof JOB_TYPE];
export type ViaType = typeof VIA_TYPE[keyof typeof VIA_TYPE];

import type { MovementStatus } from "~/db/schema/jobs-schema";

export interface Customer {
    id: string;
    firstName: string;
    lastName?: string;
    email?: string;
    phone?: string;
}


// Base Entity Types
export interface Job {
    id: number;
    operatorId: string;
    sourceId?: string;
    customerId: string;
    customerReference?: string;
    quoteStatus: QuoteStatus;
    bookingStatus: BookingStatus;
    jobDate: number;
    type: JobType;
    totalPrice: number;
    prefix: string;
    customer?: Customer;
    // Status tracking fields
    statusUpdatedAt?: number;
    cancelledBy?: string;
    cancellationReason?: string;
    createdAt: Date;
    updatedAt: Date;
}


export interface Quote extends Job {
    type: "Quote";
}

export interface Booking extends Job {
    type: "Booking";
}


export type JobQueryParams = {
    type?: JobType;
    status?: QuoteStatus | BookingStatus;
    customerId?: string;
    search?: string;
    fromDate?: Date;
    toDate?: Date;
    page?: number;
    limit?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
};

export interface Address {
    id: number;
    name?: string;
    latitude?: string;
    longitude?: string;
    departureDate?: number;
    arrivalDate?: number;
    passengers: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Journey {
    id: number;
    jobId: number;
    vehicleClassId?: string;
    flightNumber?: string;
    isFlightEnabled: boolean;
    notes?: string;
    isReturn: boolean;
    collectionAddressId?: number;
    destinationAddressId?: number;
    returnCollectionAddressId?: number;
    returnDestinationAddressId?: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface Via {
    id: number;
    journeyId: number;
    addressId: number;
    type: ViaType;
}

export interface Movement {
    id: number;
    journeyId: number;
    vehicleId?: string;
    vehicleTypeId?: string;
    price: number;
    vat: number;
    vatType?: string;
    totalPrice: number;
    numberOfDrivers: number;
    status: MovementStatus;
    createdAt: Date;
    updatedAt: Date;
}

export interface DriverMovement {
    id: number;
    movementId: number;
    driverId: string;
    createdAt: Date;
}

// Extended Types with Relations
export interface JobWithDetails extends Job {
    customer: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
        phone: string;
    };
    source?: {
        id: string;
        name: string;
    };
    cancelledByUser?: {
        id: string;
        firstName: string;
        lastName: string;
        email: string;
    };
    journeys: JourneyWithDetails[];
}

export interface JourneyWithDetails extends Journey {
    collectionAddress?: Address;
    destinationAddress?: Address;
    returnCollectionAddress?: Address;
    returnDestinationAddress?: Address;
    vehicleClass?: {
        id: string;
        name: string;
        description?: string;
    };
    vias: ViaWithAddress[];
    movements: MovementWithDetails[];
}

export interface ViaWithAddress extends Via {
    address: Address;
}

export interface MovementWithDetails extends Movement {
    vehicle?: {
        id: string;
        registrationNumber: string;
        make: string;
        model: string;
    };
    vehicleType?: {
        id: string;
        name: string;
        description?: string;
    };
    driverMovements: DriverMovementWithDriver[];
}

export interface DriverMovementWithDriver extends DriverMovement {
    driver: {
        id: string;
        firstName: string;
        lastName: string;
        licenseNumber: string;
        phone: string;
        email: string;
    };
}

// List Item Types for Tables
export interface JobListItem {
    id: number;
    prefix: string;
    type: JobType;
    quoteStatus: QuoteStatus;
    bookingStatus: BookingStatus;
    customerName: string;
    customerEmail: string;
    jobDate: number;
    totalPrice: number;
    journeyCount: number;
    createdAt: Date;
}

// Summary Types for Dashboard
export interface JobSummary {
    totalJobs: number;
    totalQuotes: number;
    totalBookings: number;
    totalRevenue: number;
    newQuotes: number;
    openQuotes: number;
    confirmedBookings: number;
    provisionalBookings: number;
}

// Form Types
export interface CreateJobForm {
    customerId: string;
    sourceId?: string;
    customerReference?: string;
    jobDate: number;
    type: JobType;
    quoteStatus?: QuoteStatus;
    bookingStatus?: BookingStatus;
}

export interface CreateCompleteJobForm extends CreateJobForm {
    journeys: CreateJourneyForm[];
}

export interface CreateJourneyForm {
    vehicleClassId?: string;
    flightNumber?: string;
    isFlightEnabled: boolean;
    notes?: string;
    isReturn?: boolean;
    collectionAddress: CreateAddressForm;
    destinationAddress: CreateAddressForm;
    returnCollectionAddress?: CreateAddressForm;
    returnDestinationAddress?: CreateAddressForm;
    vias?: CreateViaForm[];
    movements: CreateMovementForm[];
}

export interface CreateAddressForm {
    name?: string;
    latitude?: number;
    longitude?: number;
    departureDate?: number;
    arrivalDate?: number;
    passengers?: number;
}

export interface CreateViaForm {
    address: CreateAddressForm;
    type: ViaType;
}

export interface CreateMovementForm {
    vehicleId?: string;
    vehicleTypeId?: string;
    price: number;
    vat?: number;
    vatType?: string;
    numberOfDrivers?: number;
    driverIds?: string[]; // Array of driver IDs to assign
}

export interface CreateDriverMovementForm {
    movementId: number;
    driverId: string;
}

// Update Form Types
export interface UpdateJobForm {
    sourceId?: string;
    customerReference?: string;
    quoteStatus?: QuoteStatus;
    bookingStatus?: BookingStatus;
    jobDate?: number;
    totalPrice?: number;
    // Status tracking updates
    statusUpdatedAt?: number;
    cancelledBy?: string;
    cancellationReason?: string;
}

// Filter & Sort Types
export type JobSortKey = 'id' | 'prefix' | 'type' | 'quoteStatus' | 'bookingStatus' | 'jobDate' | 'totalPrice' | 'createdAt';

export interface JobSort {
    field: JobSortKey;
    order: 'asc' | 'desc';
}

export interface JobFilters {
    type?: JobType;
    quoteStatus?: QuoteStatus;
    bookingStatus?: BookingStatus;
    customerId?: string;
    sourceId?: string;
    dateFrom?: number;
    dateTo?: number;
    minAmount?: number;
    maxAmount?: number;
    search?: string;
}

// API Response Types
export interface JobsResponse {
    data: JobListItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface JobDetailsResponse {
    job: JobWithDetails;
}

export interface JobCreateResponse {
    success: boolean;
    job?: Job;
    error?: string;
} 