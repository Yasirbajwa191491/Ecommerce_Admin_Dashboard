export interface Movement {
    id: number;
    vehicleTypeId: string;
    vehicleId?: string;
    driverId?: string;
    price: number;
    vat: string;
    totalVatPrice: number;
    totalPrice: number;
    status: string;
}
