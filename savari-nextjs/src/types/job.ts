
export type Address = {
    id?: string;
    feedName: string;
    icon: string;
    name: string;
    firstLineAddress: string;
    secondLineAddress: string;
    county: string;
    postCode: string;
    latitude: string;
    longitude: string;
    arrivalDate: Date | null | undefined;
    departureDate: Date | null | undefined;
    country: string;
    passengers: number | undefined;
};

export type Movement = {
    id: number;
    dateTime: string;
    driver?: any[];
    pickup: string;
    destination: string;
    vehicle?: any[];
    pass: number;
    status: 'Unassigned' | 'Assigned' | 'Dispatched' | 'Accepted' | 'Rejected' | 'Completed';
};

export type Journey = {
    id: number;
    pickup?: Address;
    destination?: Address;
    movements: Movement[];
    isReturn?: boolean;
    returnPickup?: Address;
    viaPickups?: Address[];
    viaDropOffs?: Address[];
    vehicleClass?: string;
    luggageTypes?: string[];
    notes?: string;
};

export type Job = {
    jobId: string;
    id: number;
    customer: string;
    customerId: string;
    customerReference?: string;
    customerBusiness?: string;
    invoiceStatus: string;
    bookingStatus: string;
    journeys?: Journey[];
};

export type MovementWithContext = Movement & {
    job: Job;
    journey: Journey;
};

export type Column = {
    label: string;
    key: string;
    className?: string;
    isCheckbox?: boolean;
};

export type Driver = {
    id: string;
    firstName: string;
    lastName: string;
};

export type Vehicle = {
    id: string;
    registrationNumber: string;
    nickname?: string;
};
