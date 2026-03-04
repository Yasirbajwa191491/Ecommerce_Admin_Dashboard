export interface Vehicle {
    id: string;
    nickname: string;
    registrationNumber: string;
    class: string;
    type: string;
    status: 'Active' | 'Inactive';
    maxSeats?: number | null;
    make?: string | null;
    model?: string | null;
    fuelType?: string | null;
    vin?: string | null;
}

export type VehicleFormValues = Omit<Vehicle, 'id'>; 