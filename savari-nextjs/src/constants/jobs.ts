import type { Address } from "~/types/job";


export const createNewAddress = (overrides: Partial<Address> = {}): Address => ({
    feedName: "",
    icon: "",
    name: "",
    firstLineAddress: "",
    secondLineAddress: "",
    county: "",
    postCode: "",
    latitude: "",
    longitude: "",
    arrivalDate: undefined,
    departureDate: undefined,
    country: "",
    passengers: undefined,
    ...overrides
});

export const BaseAddressConstant: Address = {
    feedName: "",
    icon: "",
    name: "",
    firstLineAddress: "",
    secondLineAddress: "",
    county: "",
    postCode: "",
    latitude: "",
    longitude: "",
    arrivalDate: undefined,
    departureDate: undefined,
    country: "",
    passengers: undefined
}

export const BaseVehicleConstant = {
    vehicleType: '',
    vehicleClass: '',
    passengers: '',
    NumberOfdrivers: 1,
    NumberOfPersonalAssistant: 0,
    luggage: '',
    vehiclePrice: '',
    vat: '',
    totalPrice: '',
    features: '',
}

export const DriversSelectionNumberConstant = [
    {
        value: '1',
        label: 1
    },
    {
        value: '2',
        label: 2
    },
    {
        value: '3',
        label: 3
    },
    {
        value: '4',
        label: 4
    },
    {
        value: '5',
        label: 5
    }
]

export const PersonalAssistantASelectionNumberConstant = [
    {
        value: '0',
        label: 0
    },
    {
        value: '1',
        label: 1
    },
    {
        value: '2',
        label: 2
    },
    {
        value: '3',
        label: 3
    },
    {
        value: '4',
        label: 4
    },
    {
        value: '5',
        label: 5
    }]



export const STATUS_STYLES = {
    New: "bg-blue-100 text-blue-800",
    Confirmed: "bg-green-100 text-green-800",
    Cancelled: "bg-red-100 text-red-800",
    Provisional: "bg-yellow-100 text-yellow-800",
    Open: "bg-amber-100 text-amber-800",
    Accepted: "bg-green-100 text-green-800",
    Declined: "bg-red-100 text-red-800",
} as const;

export type StatusKey = keyof typeof STATUS_STYLES;