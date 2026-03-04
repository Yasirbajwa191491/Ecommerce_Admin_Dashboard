import { useState } from 'react';
import {
    addMinutes,
    buildMainJourneyForwardArray,
    buildReturnJourneyForwardArray,
    fetchRouteData,
    getJourneyImentndexFromPath,
    subtractMinutes
} from '../utils/journeyCalculationUtils';

export const useJourneyCalculations = (form: any, path: string) => {
    const [isCalculating, setIsCalculating] = useState(false);

    // Get journey data from form
    const getJourneyData = () => {
        const journeyIndex = getJourneyImentndexFromPath(path);
        if (journeyIndex === null) {
            return null;
        }

        try {
            const journeys = form.getValues('journeys');
            return { journey: journeys?.[journeyIndex] || null, journeyIndex };
        } catch (error) {
            return null;
        }
    };

    // Helper to safely get target mapping with null check
    const getTargetMapping = (route: any, targetValidIndex: number) => {
        if (!route?.validAddressMapping || targetValidIndex >= route.validAddressMapping.length) {
            return null;
        }
        return route.validAddressMapping[targetValidIndex];
    };

    // Main journey forward calculation (collection -> stops -> destination)
    const calculateMainJourneyForward = async (addresses: any[], departureDate: Date, journey: any, journeyIndex: number) => {
        const route = await fetchRouteData(addresses);
        if (!route || !route.validAddressMapping) {
            return;
        }


        let cumulativeTime = 0;
        let stopIndex = 0; // Track stop index separately

        if (route.legs && route.legs.length > 0) {
            route.legs.forEach((leg: any, legIndex: number) => {
                cumulativeTime += leg.duration / 60;
                const currentTime = addMinutes(departureDate, cumulativeTime);

                const targetValidIndex = legIndex + 1;

                const targetMapping = getTargetMapping(route, targetValidIndex);
                if (!targetMapping) return;

                const targetAddress = addresses[targetMapping.originalIndex];

                if (targetAddress.feedName?.includes('Stop')) {
                    // Use the stopIndex to match stops by position rather than feedName
                    if (stopIndex < (journey.stops?.length || 0)) {
                        form.setValue(`journeys.${journeyIndex}.stops.${stopIndex}.arrivalDate`, currentTime, { shouldDirty: true });
                        form.setValue(`journeys.${journeyIndex}.stops.${stopIndex}.departureDate`, currentTime, { shouldDirty: true });
                        stopIndex++; // Move to next stop
                    }
                } else if (targetAddress.feedName === 'Destination') {
                    form.setValue(`journeys.${journeyIndex}.destination.arrivalDate`, currentTime, { shouldDirty: true });
                    form.setValue(`journeys.${journeyIndex}.destination.departureDate`, currentTime, { shouldDirty: true });
                }
            });
        }

        form.trigger();
    };

    // Main journey backward calculation (destination -> stops -> collection)
    const calculateMainJourneyBackward = async (addresses: any[], arrivalDate: Date, journey: any, journeyIndex: number) => {
        const route = await fetchRouteData(addresses);
        if (!route || !route.validAddressMapping) return;

        const totalDurationMinutes = route.duration / 60;

        const collectionDepartureTime = subtractMinutes(arrivalDate, totalDurationMinutes);

        // Set collection time
        const collectionMapping = route.validAddressMapping.find((mapping: any) =>
            mapping && addresses[mapping.originalIndex]?.feedName === 'Collection'
        );
        if (collectionMapping) {
            form.setValue(`journeys.${journeyIndex}.collection.departureDate`, collectionDepartureTime, { shouldDirty: true });
            form.setValue(`journeys.${journeyIndex}.collection.arrivalDate`, collectionDepartureTime, { shouldDirty: true });
        }

        // Handle stops in reverse - using forward array order but calculating times backward
        if (route.legs && route.legs.length > 1 && journey.stops?.length > 0) {
            let cumulativeTime = 0;

            // Process legs in reverse order to calculate stop times backward
            for (let legIndex = route.legs.length - 1; legIndex >= 0; legIndex--) {
                const leg = route.legs[legIndex];
                cumulativeTime += leg.duration / 60;

                // Calculate which stop this leg corresponds to
                const stopIndex = legIndex - 1; // Leg 0 maps to Stop 0, Leg 1 maps to Stop 1, etc.

                if (stopIndex >= 0 && stopIndex < journey.stops.length) {
                    const stopTime = subtractMinutes(arrivalDate, cumulativeTime);
                    form.setValue(`journeys.${journeyIndex}.stops.${stopIndex}.arrivalDate`, stopTime, { shouldDirty: true });
                    form.setValue(`journeys.${journeyIndex}.stops.${stopIndex}.departureDate`, stopTime, { shouldDirty: true });
                }
            }
        }

        form.trigger();
    };

    // Return journey forward calculation (returnCollection -> returnStops -> returnDestination)
    const calculateReturnJourneyForward = async (addresses: any[], departureDate: Date, journey: any, journeyIndex: number) => {
        const route = await fetchRouteData(addresses);
        if (!route || !route.validAddressMapping) {
            return;
        }

        const returnStopsCount = journey.returnStops?.length || 0;
        let cumulativeTime = 0;

        if (route.legs && route.legs.length > 0) {
            route.legs.forEach((leg: any, legIndex: number) => {
                cumulativeTime += leg.duration / 60;
                const currentTime = addMinutes(new Date(departureDate), cumulativeTime);
                const targetValidIndex = legIndex + 1;

                const targetMapping = getTargetMapping(route, targetValidIndex);
                if (!targetMapping) {
                    return;
                }

                const originalIndex = targetMapping.originalIndex;
                
                // Calculate position based on array structure: [returnCollection, ...returnStops, returnDestination]
                // returnCollection is at index 0, returnStops are at indices 1 to returnStopsCount, returnDestination is at last index
                if (originalIndex > 0 && originalIndex <= returnStopsCount) {
                    // This is a return stop (indices 1 to returnStopsCount)
                    const stopIndex = originalIndex - 1; // Convert to 0-based index for stops array
                    if (stopIndex < returnStopsCount) {
                        form.setValue(`journeys.${journeyIndex}.returnStops.${stopIndex}.arrivalDate`, currentTime, { shouldDirty: true });
                        form.setValue(`journeys.${journeyIndex}.returnStops.${stopIndex}.departureDate`, currentTime, { shouldDirty: true });
                    }
                } else if (originalIndex === returnStopsCount + 1) {
                    // This is the return destination (last index)
                    form.setValue(`journeys.${journeyIndex}.returnDestination.arrivalDate`, currentTime, { shouldDirty: true });
                    form.setValue(`journeys.${journeyIndex}.returnDestination.departureDate`, currentTime, { shouldDirty: true });
                }
                // Note: returnCollection (index 0) times are set in handleReturnCollectionClick
            });
        }

        form.trigger();
    };

    // Return journey backward calculation (returnDestination -> returnStops -> returnCollection)
    const calculateReturnJourneyBackward = async (addresses: any[], arrivalDate: Date, journey: any, journeyIndex: number) => {
        const route = await fetchRouteData(addresses);
        if (!route || !route.validAddressMapping) return;

        const totalDurationMinutes = route.duration / 60;
        const returnCollectionDepartureTime = subtractMinutes(new Date(arrivalDate), totalDurationMinutes);

        // Set return collection time
        const returnCollectionMapping = route.validAddressMapping.find((mapping: any) =>
            mapping && addresses[mapping.originalIndex]?.feedName === 'Return Collection'
        );
        if (returnCollectionMapping) {
            form.setValue(`journeys.${journeyIndex}.returnCollection.departureDate`, returnCollectionDepartureTime, { shouldDirty: true });
            form.setValue(`journeys.${journeyIndex}.returnCollection.arrivalDate`, returnCollectionDepartureTime, { shouldDirty: true });
        }

        // Handle return stops in reverse - using forward array order but calculating times backward
        if (route.legs && route.legs.length > 1 && journey.returnStops?.length > 0) {
            let cumulativeTime = 0;

            // Process legs in reverse order to calculate return stop times backward
            for (let legIndex = route.legs.length - 1; legIndex >= 0; legIndex--) {
                const leg = route.legs[legIndex];
                cumulativeTime += leg.duration / 60;

                // Calculate which return stop this leg corresponds to
                const returnStopIndex = legIndex - 1; // Leg 0 maps to Return Stop 0, Leg 1 maps to Return Stop 1, etc.

                if (returnStopIndex >= 0 && returnStopIndex < journey.returnStops.length) {
                    const stopTime = subtractMinutes(new Date(arrivalDate), cumulativeTime);
                    form.setValue(`journeys.${journeyIndex}.returnStops.${returnStopIndex}.arrivalDate`, stopTime, { shouldDirty: true });
                    form.setValue(`journeys.${journeyIndex}.returnStops.${returnStopIndex}.departureDate`, stopTime, { shouldDirty: true });
                }
            }
        }

        form.trigger();
    };

    // Case 1: Collection icon clicked - calculate ONLY main journey forward (collection -> stops -> destination)
    const handleCollectionClick = async () => {
        const result = getJourneyData();
        if (!result?.journey || result.journeyIndex === null) return;

        const { journey, journeyIndex } = result;
        const departureDate = form.getValues(`${path}.departureDate`);
        if (!departureDate) return;


        // Ensure we have a proper Date object
        const validDepartureDate = new Date(departureDate);
        if (isNaN(validDepartureDate.getTime())) {
            return;
        }

        // First, synchronize collection's own arrival date with departure date
        form.setValue(`journeys.${journeyIndex}.collection.arrivalDate`, validDepartureDate, { shouldDirty: true });

        setIsCalculating(true);

        try {
            const addresses = buildMainJourneyForwardArray(journey);

            await calculateMainJourneyForward(addresses, validDepartureDate, journey, journeyIndex);
        } catch (error) {
        } finally {
            setIsCalculating(false);
        }
    };

    // Case 2: Destination icon clicked - calculate main journey backward (destination -> stops -> collection)
    const handleDestinationClick = async () => {
        const result = getJourneyData();
        if (!result?.journey || result.journeyIndex === null) return;

        const { journey, journeyIndex } = result;
        const arrivalDate = form.getValues(`${path}.arrivalDate`);
        if (!arrivalDate) return;


        // Ensure we have a proper Date object
        const validArrivalDate = new Date(arrivalDate);
        if (isNaN(validArrivalDate.getTime())) {
            return;
        }

        // First, synchronize destination's own departure date with arrival date
        form.setValue(`journeys.${journeyIndex}.destination.departureDate`, validArrivalDate, { shouldDirty: true });

        setIsCalculating(true);

        try {
            // Use forward array (A,B,C) instead of backward array (C,B,A) for consistent route calculation
            const addresses = buildMainJourneyForwardArray(journey);

            await calculateMainJourneyBackward(addresses, validArrivalDate, journey, journeyIndex);
        } catch (error) {
        } finally {
            setIsCalculating(false);
        }
    };

    // Case 3: Return Collection icon clicked - calculate return journey forward (returnCollection -> returnStops -> returnDestination)
    const handleReturnCollectionClick = async () => {
        const result = getJourneyData();
        if (!result?.journey || result.journeyIndex === null) {
            return;
        }

        const { journey, journeyIndex } = result;
        const departureDate = form.getValues(`${path}.departureDate`);
        if (!departureDate) {
            return;
        }

        // Ensure we have a proper Date object
        const validDepartureDate = new Date(departureDate);
        if (isNaN(validDepartureDate.getTime())) {
            return;
        }

        // First, synchronize return collection's own arrival date with departure date
        form.setValue(`journeys.${journeyIndex}.returnCollection.arrivalDate`, validDepartureDate, { shouldDirty: true });

        setIsCalculating(true);

        try {
            const addresses = buildReturnJourneyForwardArray(journey);
            await calculateReturnJourneyForward(addresses, validDepartureDate, journey, journeyIndex);
        } catch (error) {
        } finally {
            setIsCalculating(false);
        }
    };

    // Case 4: Return Destination icon clicked - calculate ONLY return journey backward (returnDestination -> returnStops -> returnCollection)
    const handleReturnDestinationClick = async () => {
        const result = getJourneyData();
        if (!result?.journey || result.journeyIndex === null) return;

        const { journey, journeyIndex } = result;
        const arrivalDate = form.getValues(`${path}.arrivalDate`);
        if (!arrivalDate) return;


        // Ensure we have a proper Date object
        const validArrivalDate = new Date(arrivalDate);
        if (isNaN(validArrivalDate.getTime())) {
            return;
        }

        // First, synchronize return destination's own departure date with arrival date
        form.setValue(`journeys.${journeyIndex}.returnDestination.departureDate`, validArrivalDate, { shouldDirty: true });

        setIsCalculating(true);

        try {
            // Use forward array instead of backward array for consistent route calculation
            const addresses = buildReturnJourneyForwardArray(journey);

            await calculateReturnJourneyBackward(addresses, validArrivalDate, journey, journeyIndex);
        } catch (error) {
        } finally {
            setIsCalculating(false);
        }
    };

    return {
        isCalculating,
        handleCollectionClick,
        handleDestinationClick,
        handleReturnCollectionClick,
        handleReturnDestinationClick,
    };
};