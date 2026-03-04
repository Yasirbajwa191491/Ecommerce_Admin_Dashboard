import { createNewAddress } from "~/constants/jobs";

export const createQuoteDefaultValue = {
    customerId: "",
    source: "",
    customerReference: "",
    journeyType: "",
    vehicleClassId: "",
    luggageId: "",
    notes: "",
    movements: [
        {
            return: false,
            flightNumber: "",
            isFlightEnabled: false,
            name: "",
            collection: createNewAddress({
                feedName: "Collection"
            }),
            destination: createNewAddress({
                feedName: "Destination"
            }),
            stops: [],
            vehicles: [],
            returnStops: []
        }
    ],
}