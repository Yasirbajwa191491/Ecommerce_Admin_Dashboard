export interface MovementSummary {
    id: number;
    dateTime: string; // ISO string in UTC
    pickup: string;
    destination: string;
    driver: Array<{
        id: string;
        firstName: string;
        lastName: string | null;
    }>;
    vehicle: Array<{
        id: string;
        registrationNumber: string;
        nickname?: string | null;
        class?: string | null;
        className?: string | null;
    }>;
    pass: number;
    status: "Assigned" | "Unassigned" | "Dispatched" | "Accepted" | "Rejected";
}

export interface Address {
    id?: number;
    name?: string;
    firstLine?: string;
    secondLine?: string;
    postCode?: string;
    county?: string;
    country?: string;
    latitude?: number;
    longitude?: number;
    departureDate?: Date;
    arrivalDate?: Date;
    passengers?: number;
}

export interface JourneySummary {
    id: number;
    isReturn: boolean;
    flightNumber?: string;
    name?: string;
    notes?: string;
    pickup?: Address;
    destination?: Address;
    returnPickup?: Address;
    returnDestination?: Address;
    viaPickups?: Address[];
    viaDropOffs?: Address[];
    movements: MovementSummary[];
}

export interface JobMovementsSummary {
    jobId: string; // `${prefix}${id}`
    id: number;
    customer: string; // full name
    customerId: string;
    customerReference?: string;
    customerBusiness?: string;
    bookingStatus: string;
    invoiceStatus: string;
    journeys: JourneySummary[];
}

export type BookingStatus = "Confirmed" | "New" | "Provisional" | "Cancelled";
