// types/pdf-types.ts
import type { VehicleType } from "~/hooks";
import type { JourneyType } from "~/hooks/queries/use-journey-type";
import type { LuggageType } from "~/hooks/queries/use-luggage-types";
import type { VehicleClass } from "~/hooks/queries/use-vehicle-classes";
import type { SettingsData } from "~/lib/validations/operator-settings";

export interface MovementDriver {
    id: string;
    firstName: string;
    lastName: string;
}

export interface MovementVehicle {
    id: string;
    registrationNumber?: string;
    nickname?: string;
    vehicleClassId?: string;
}

export interface Movement {
    id: number;
    dateTime: string;
    pickup: string;
    destination: string;
    driver: MovementDriver[];
    vehicle: MovementVehicle[];
    pass: number;
    status: string;
}

export interface SelectedMovement {
    id: number;
    jobId: string;
    customer: string;
    customerId: string;
    bookingStatus: string;
    invoiceStatus: string;
    journeys: {
        id: number;
        movement: Movement;
    }[];
}

export interface DispatcherPdfProps {
    selectedMovements: SelectedMovement[];
    operatorData: SettingsData | null;
    vehicleClasses: VehicleClass[];
    luggageTypes: LuggageType[];
    journeyTypes: JourneyType[];
    allDriversData: any[];
    vehicleTypes: VehicleType[];
    operatorTimeZone: string;
    currencySign: string;
}