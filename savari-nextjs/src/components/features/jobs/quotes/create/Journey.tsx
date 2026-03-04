import { DateTime } from "luxon";
import { useEffect, useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";
import { createNewAddress } from "~/constants/jobs";
import { useOperatorTimezone } from "~/hooks/queries/use-auth";
import { calculateTotalWithVAT, calculateVAT } from "~/lib/utils/financial";
import JourneyTabs from "../../shared/JourneyTabs";
import JourneyDetails from "./JourneyDetails";
import JourneyInfo from "./JourneyInfo";

// Helper function to convert UTC date to 00:00 in operator timezone, then back to UTC
const setTimeToMidnightInOperatorTimezone = (utcDate: Date | string | null, operatorTimezone: string): Date | null => {
    if (!utcDate || !operatorTimezone) return null;

    // Convert UTC date to DateTime
    let utcDateTime: DateTime;
    if (typeof utcDate === "string") {
        utcDateTime = DateTime.fromISO(utcDate, { zone: "utc" });
    } else {
        utcDateTime = DateTime.fromJSDate(utcDate, { zone: "utc" });
    }

    if (!utcDateTime.isValid) return null;

    // Convert to operator timezone
    const localDateTime = utcDateTime.setZone(operatorTimezone);

    // Set time to 00:00 (midnight) in operator timezone  
    const midnightLocal = localDateTime.startOf('day');

    // Convert back to UTC
    return midnightLocal.toUTC().toJSDate();
};

// Utility function to create a new address without ID from an existing address
const createNewAddressFromExisting = (
    existingAddress: any,
    feedName: string,
    passengers?: number | null,
    arrivalDate?: Date | string | null,
    departureDate?: Date | string | null
) => {
    const { id, ...addressWithoutId } = existingAddress;
    return {
        ...addressWithoutId,
        feedName,
        // Use provided dates or reset to null
        arrivalDate: arrivalDate !== undefined ? arrivalDate : null,
        departureDate: departureDate !== undefined ? departureDate : null,
        // Fixed passenger assignment logic - prioritize explicitly passed passengers parameter
        passengers: (passengers !== undefined && passengers !== null)
            ? passengers
            : typeof existingAddress.passengers === 'number'
                ? existingAddress.passengers
                : 0
    };
};

// Utility function to create a new movement without ID from an existing movement
const createNewMovementFromExisting = (existingMovement: any) => {
    const { id, ...movementWithoutId } = existingMovement;
    return {
        ...movementWithoutId,
        // Ensure all required fields are present
        vehicleTypeId: movementWithoutId.vehicleTypeId || "",
        price: movementWithoutId.price || "",
        vat: movementWithoutId.vat || "income",
        vatType: movementWithoutId.vatType || "",
        totalPrice: movementWithoutId.totalPrice || 0,
        totalVatPrice: movementWithoutId.totalVatPrice || 0,
        numberOfDrivers: movementWithoutId.numberOfDrivers || 1,
    };
};

// Utility function to calculate total price for a movement
const calculateMovementTotalPrice = (movement: any) => {
    const price = parseFloat(movement.price) || 0;
    const vatValue = movement.vat || "no";

    // Only calculate VAT for numeric values (20 or 5)
    if (price > 0 && (vatValue === "20" || vatValue === "5")) {
        const vatPercentage = parseFloat(vatValue);
        const vatAmount = calculateVAT(price, vatPercentage);
        const total = calculateTotalWithVAT(price, vatPercentage);
        return {
            totalVatPrice: vatAmount,
            totalPrice: total
        };
    } else if (price > 0) {
        // For non-numeric VAT values (exempt, no, goodsIncome, service, income), no VAT is applied
        return {
            totalVatPrice: 0,
            totalPrice: price
        };
    }

    return {
        totalVatPrice: 0,
        totalPrice: 0
    };
};

// Utility function to calculate total price for a journey based on its movements
const calculateJourneyTotalPrice = (movements: any[]) => {
    return movements.reduce((sum: number, movement: any) => {
        const { totalPrice } = calculateMovementTotalPrice(movement);
        return sum + (totalPrice || 0);
    }, 0);
};

interface MovementProps {
    form: any;
    onRecalculateJobTotal?: () => void;
}

export default function Movement({ form, onRecalculateJobTotal }: MovementProps) {
    const journeys = useWatch({ control: form.control, name: "journeys" });
    const [activeJourneyIndex, setActiveJourneyIndex] = useState(0);
    const operatorTimezone = useOperatorTimezone();

    // Utility function to recalculate job total price
    const recalculateJobTotalPrice = onRecalculateJobTotal || (() => {
        setTimeout(() => {
            const allJourneys = form.getValues("journeys") || [];
            const totalJobPrice = allJourneys.reduce((sum: number, journey: any) => {
                return sum + (parseFloat(journey.totalPrice) || 0);
            }, 0);
            form.setValue("totalPrice", totalJobPrice, { shouldDirty: true });
        }, 0);
    });

    const {
        fields: journeysFields,
        append: addJourney,
        remove: removeJourney
    } = useFieldArray({
        control: form.control,
        name: "journeys",
    });

    // Watch return status changes directly
    const returnStatuses = form.watch("journeys")?.map((m: any) => m.return) || [];

    // Reset active journey index when journeys array changes and current index is out of bounds
    useEffect(() => {
        const journeysLength = journeysFields.length;
        if (journeysLength > 0 && activeJourneyIndex >= journeysLength) {
            setActiveJourneyIndex(0);
        }
    }, [journeysFields.length, activeJourneyIndex]);

    useEffect(() => {
        // Only process journeys that actually exist in journeysFields
        journeysFields.forEach((field, index) => {
            const journey = form.getValues(`journeys.${index}`);
            if (!journey) {
                return;
            }

            const shouldIncludeReturns = journey.return;

            if (shouldIncludeReturns) {
                // Get the destination's departureDate and set time to 00:00 in operator timezone
                const destinationDepartureDate = journey.destination?.departureDate;
                const midnightDate = setTimeToMidnightInOperatorTimezone(destinationDepartureDate, operatorTimezone);

                // Get current return journey data to preserve existing dates
                const currentReturnCollection = form.getValues(`journeys.${index}.returnCollection`);
                const currentReturnDestination = form.getValues(`journeys.${index}.returnDestination`);

                // For vehicle to stay: return collection = destination, return destination = collection
                // Only create new addresses if they don't already exist (to avoid overwriting existing data)
                if (!currentReturnCollection) {
                    form.setValue(`journeys.${index}.returnCollection`,
                        createNewAddressFromExisting(
                            journey.destination,
                            "Return Collection",
                            journey.collection.passengers,
                            midnightDate,
                            midnightDate
                        ),
                        { shouldDirty: true }
                    );
                }

                if (!currentReturnDestination) {
                    form.setValue(`journeys.${index}.returnDestination`,
                        createNewAddressFromExisting(
                            journey.collection,
                            "Return Destination",
                            0,
                            midnightDate,
                            midnightDate
                        ),
                        { shouldDirty: true }
                    );
                }

                // INITIAL COPY: Only copy stops if returnStops is currently empty or undefined
                // This happens when "Vehicle to Stay" is first enabled
                const currentReturnStops = form.getValues(`journeys.${index}.returnStops`);

                if (!currentReturnStops || currentReturnStops.length === 0) {
                    // Create return stops by copying and reversing the original stops
                    const originalStops = journey.stops || [];

                    const returnStops = originalStops.map((stop: any) =>
                        createNewAddressFromExisting(
                            stop,
                            "Return Stop",
                            undefined,
                            midnightDate,
                            midnightDate
                        )
                    ).reverse();

                    form.setValue(`journeys.${index}.returnStops`, returnStops, { shouldDirty: true });
                } else {
                    // Return stops already exist, skip creation
                }
            } else {
                // Clear return fields if return is disabled
                form.setValue(`journeys.${index}.returnCollection`, undefined, { shouldDirty: true });
                form.setValue(`journeys.${index}.returnStops`, [], { shouldDirty: true });
                form.setValue(`journeys.${index}.returnDestination`, undefined, { shouldDirty: true });
            }
        });
    }, [journeysFields.length, returnStatuses.filter((_: any, index: number) => index < journeysFields.length).join(',')]); // Only watch return statuses for existing journeys

    const handleJourneyClick = (index: number) => {
        setActiveJourneyIndex(index);
    };

    const handleAddJourney = () => {
        // Get the current length before adding to set the active index
        const currentLength = journeysFields.length;

        // Filter out journeys with "return" or "duplicated" in their names to get the next original journey number
        const allJourneys = form.getValues("journeys") || [];
        const originalJourneys = allJourneys.filter((journey: any) => {
            const name = journey.name?.toLowerCase() || "";
            return !name.includes("return") && !name.includes("duplicated");
        });
        const journeyNumber = originalJourneys.length + 1;

        const newJourney = {
            collection: createNewAddress({ feedName: "Collection" }),
            stops: [],
            destination: {
                ...createNewAddress({ feedName: "Destination" }),
                passengers: 0 // Set passengers to 0 for destination
            },
            return: false,
            flightNumber: "",
            isFlightEnabled: false,
            name: `Journey ${journeyNumber}`,
            vehicles: [],
            movements: [], // Initialize empty movements array
            totalPrice: 0, // Initialize with 0 total price
        };

        addJourney(newJourney);
        setActiveJourneyIndex(currentLength);

        // Recalculate job total price after adding journey
        recalculateJobTotalPrice();
    };

    const handleDuplicateJourney = (journeyIndex: number) => {
        // Get the current journey data
        const currentJourney = form.getValues(`journeys.${journeyIndex}`);

        let name = currentJourney.name;
        if (!name?.toLowerCase().includes("(duplicated)")) {
            name = `${name} (Duplicated)`;
        }

        // Copy movements with proper total price calculations
        const copiedMovements = currentJourney.movements ? currentJourney.movements.map((movement: any) => {
            const newMovement = createNewMovementFromExisting(movement);
            const { totalVatPrice, totalPrice } = calculateMovementTotalPrice(newMovement);
            return {
                ...newMovement,
                totalVatPrice,
                totalPrice
            };
        }) : [];

        // Calculate total price for the new journey
        const journeyTotalPrice = calculateJourneyTotalPrice(copiedMovements);

        // Create a deep copy of the journey data with NEW addresses (without IDs)
        const duplicatedJourney = {
            collection: createNewAddressFromExisting(currentJourney.collection, "Collection"),
            stops: currentJourney.stops ? currentJourney.stops.map((stop: any) =>
                createNewAddressFromExisting(stop, "Stop")
            ) : [],
            destination: createNewAddressFromExisting(currentJourney.destination, "Destination", 0),
            return: currentJourney.return || false,
            flightNumber: currentJourney.flightNumber || '',
            isFlightEnabled: currentJourney.isFlightEnabled || false,
            name: name || "",
            vehicles: currentJourney.vehicles ? [...currentJourney.vehicles] : [],
            movements: copiedMovements, // Copy movements with calculated totals
            totalPrice: journeyTotalPrice, // Set calculated total price
            // Copy return-related data if it exists (with new addresses)
            ...(currentJourney.returnCollection && {
                returnCollection: createNewAddressFromExisting(currentJourney.returnCollection, "Return Collection")
            }),
            ...(currentJourney.returnDestination && {
                returnDestination: createNewAddressFromExisting(currentJourney.returnDestination, "Return Destination")
            }),
            ...(currentJourney.returnStops && {
                returnStops: currentJourney.returnStops.map((stop: any) =>
                    createNewAddressFromExisting(stop, "Return Stop")
                )
            })
        };

        // Get the current length before adding
        const currentLength = journeysFields.length;

        // Add the duplicated journey
        addJourney(duplicatedJourney);

        // The new journey will be at index currentLength
        setActiveJourneyIndex(currentLength);

        // Recalculate job total price after duplicating journey
        recalculateJobTotalPrice();
    };

    const handleDeleteJourney = (journeyIndex: number) => {
        // Remove the journey
        removeJourney(journeyIndex);

        // Recalculate job total price after journey deletion
        recalculateJobTotalPrice();

        // Get the updated journeys length after removal
        const remainingJourneys = journeysFields.length - 1;

        // Adjust active journey index if necessary
        if (remainingJourneys === 0) {
            // If no journeys left, this shouldn't happen in normal flow, but handle it
            setActiveJourneyIndex(0);
        } else if (activeJourneyIndex >= remainingJourneys) {
            // If active index is beyond the new range, go to the last journey
            setActiveJourneyIndex(remainingJourneys - 1);
        } else if (activeJourneyIndex > journeyIndex) {
            // If active index is after the deleted one, shift it down by 1
            setActiveJourneyIndex(activeJourneyIndex - 1);
        }
        // If activeJourneyIndex <= journeyIndex, keep it the same
    };

    const handleAddJourneyFromDetails = (reversedJourney: any) => {
        // Get the current length before adding to set as the new active index
        const currentLength = journeysFields.length;
        // Ensure vehicles array is initialized for reversed journey
        const journeyWithVehicles = {
            ...reversedJourney,
            name: reversedJourney.name || "",
            vehicles: reversedJourney.vehicles || []
        };
        addJourney(journeyWithVehicles);

        // Set the newly added journey as active
        setActiveJourneyIndex(currentLength);

        // Recalculate job total price after adding journey from details
        recalculateJobTotalPrice();
    };

    const handleSetActiveJourney = (index: number) => {
        setActiveJourneyIndex(index);
    };

    return (
        <>
            <section className="p-4 rounded-xl">
                <JourneyTabs
                    journeys={journeysFields}
                    activeJourneyIndex={activeJourneyIndex}
                    onJourneyClick={handleJourneyClick}
                    onAddJourney={handleAddJourney}
                    form={form}
                />

                {/* Active journey Details */}
                {journeysFields.map((field, i: number) => {
                    const journey = form.watch(`journeys.${i}`);
                    const basePath = `journeys.${i}`;

                    // Only render the active journey and ensure it exists
                    if (activeJourneyIndex !== i || !journey) {
                        return null;
                    }

                    // Ensure journey has required properties with fallbacks
                    const safeJourney = {
                        collection: journey.collection || createNewAddress({ feedName: "Collection" }),
                        destination: journey.destination || createNewAddress({ feedName: "Destination" }),
                        stops: journey.stops || [],
                        return: journey.return || false,
                        flightNumber: journey.flightNumber || '',
                        isFlightEnabled: journey.isFlightEnabled || false,
                        name: journey.name || "",
                        vehicles: journey.vehicles || [],
                        returnCollection: journey.returnCollection,
                        returnDestination: journey.returnDestination,
                        returnStops: journey.returnStops || [],
                        ...journey
                    };

                    return (
                        <div key={field.id}>
                            <JourneyInfo
                                form={form}
                                basePath={basePath}
                                journeyIndex={i}
                                totalJourneys={journeysFields.length}
                                onDuplicate={handleDuplicateJourney}
                                onDeleteJourney={handleDeleteJourney}
                            />
                            <JourneyDetails
                                form={form}
                                basePath={basePath}
                                journeyIndex={i}
                                journey={safeJourney}
                                onAddJourney={handleAddJourneyFromDetails}
                                onSetActiveJourney={handleSetActiveJourney}
                                onRecalculateJobTotal={recalculateJobTotalPrice}
                            />
                        </div>
                    );
                })}
            </section>
        </>
    );
}