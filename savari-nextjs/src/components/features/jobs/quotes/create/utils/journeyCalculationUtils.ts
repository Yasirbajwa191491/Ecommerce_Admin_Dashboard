// Utility functions for journey calculations
import { fetchRouteData, getValidAddressesWithIndices } from '../../../shared/mapUtils';

// Helper function to get valid addresses for routing (legacy compatibility)
export const getValidAddresses = (addresses: any[]) => {
    return addresses.filter(addr =>
        addr &&
        addr.latitude &&
        addr.longitude &&
        addr.latitude !== "" &&
        addr.longitude !== "" &&
        !isNaN(parseFloat(addr.latitude)) &&
        !isNaN(parseFloat(addr.longitude))
    );
};

// Helper function to add minutes to a date
export const addMinutes = (date: Date, minutes: number) => {
    // Ensure we have a proper Date object
    const validDate = new Date(date);
    if (isNaN(validDate.getTime())) {
        return new Date();
    }

    const result = new Date(validDate.getTime() + minutes * 60000);
    return result;
};

// Helper function to subtract minutes from a date
export const subtractMinutes = (date: Date, minutes: number) => {
    // Ensure we have a proper Date object
    const validDate = new Date(date);
    if (isNaN(validDate.getTime())) {
        return new Date();
    }

    const result = new Date(validDate.getTime() - minutes * 60000);
    return result;
};

// Helper function to safely get journey index from path
export const getJourneyImentndexFromPath = (path: string): number | null => {
    try {
        const pathParts = path.split('.');
        if (pathParts.length < 2) return null;
        const journeyIndexStr = pathParts[1];
        if (!journeyIndexStr) return null;
        const journeyIndex = parseInt(journeyIndexStr, 10);
        return isNaN(journeyIndex) ? null : journeyIndex;
    } catch (error) {
        return null;
    }
};

// Helper to build MAIN JOURNEY addresses array for forward calculation (collection -> stops -> destination)
export const buildMainJourneyForwardArray = (journey: any) => {
    const addresses: any[] = [];

    if (journey.collection) addresses.push(journey.collection);
    if (journey.stops && Array.isArray(journey.stops)) addresses.push(...journey.stops);
    if (journey.destination) addresses.push(journey.destination);

    return addresses;
};

// Helper to build MAIN JOURNEY addresses array for backward calculation (destination -> stops -> collection)
export const buildMainJourneyBackwardArray = (journey: any) => {
    const addresses: any[] = [];

    if (journey.destination) addresses.push(journey.destination);
    if (journey.stops && Array.isArray(journey.stops)) addresses.push(...journey.stops.slice().reverse());
    if (journey.collection) addresses.push(journey.collection);

    return addresses;
};

// Helper to build RETURN JOURNEY addresses array for forward calculation (returnCollection -> returnStops -> returnDestination)
export const buildReturnJourneyForwardArray = (journey: any) => {
    const addresses: any[] = [];

    if (journey.returnCollection) addresses.push(journey.returnCollection);
    if (journey.returnStops && Array.isArray(journey.returnStops)) addresses.push(...journey.returnStops);
    if (journey.returnDestination) addresses.push(journey.returnDestination);

    return addresses;
};

// Helper to build RETURN JOURNEY addresses array for backward calculation (returnDestination -> returnStops -> returnCollection)
export const buildReturnJourneyBackwardArray = (journey: any) => {
    const addresses: any[] = [];

    if (journey.returnDestination) addresses.push(journey.returnDestination);
    if (journey.returnStops && Array.isArray(journey.returnStops)) addresses.push(...journey.returnStops.slice().reverse());
    if (journey.returnCollection) addresses.push(journey.returnCollection);

    return addresses;
};

// Legacy functions - kept for backward compatibility but updated to use main journey only
export const buildForwardAddressArray = (journey: any) => {
    return buildMainJourneyForwardArray(journey);
};

export const buildBackwardAddressArray = (journey: any) => {
    return buildMainJourneyBackwardArray(journey);
};

// Helper to determine if a stop is a return stop based on position (legacy - may not be needed with new approach)
export const isReturnStop = (targetAddressIndex: number, mainStopsCount: number) => {
    const mainJourneyEndIndex = 1 + mainStopsCount + 1; // collection + stops + destination
    return targetAddressIndex > mainJourneyEndIndex;
};

// Helper to calculate return stop index (legacy - may not be needed with new approach)
export const getReturnStopIndex = (targetAddressIndex: number, mainStopsCount: number) => {
    const mainJourneyEndIndex = 1 + mainStopsCount + 1;
    return targetAddressIndex - mainJourneyEndIndex - 1; // Subtract return collection
};

// Re-export shared utilities for backward compatibility
export { fetchRouteData, getValidAddressesWithIndices };

