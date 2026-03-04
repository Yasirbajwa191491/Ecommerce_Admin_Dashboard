import { PlusCircleIcon, TrashIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { FormControl, FormField, FormItem } from "~/components/ui/form";
import { Label } from "~/components/ui/label";
import PageHeading from "~/components/ui/PageHeading";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { createNewAddress } from "~/constants/jobs";
import { calculateTotalWithVAT, calculateVAT } from "~/lib/utils/financial";
import MapView from "../../shared/MapView";
import MovementSection from "../../shared/MovementSection";
import JourneyDetailsTable from "./JourneyDetailsTable";
import MovementFormSheet from "./MovementFormSheet";

interface Movement {
    vehicleTypeId: string;
    price: number;
    vat: string;
    totalVatPrice: number;
    totalPrice: number;
}

interface journeyDetailsProps {
    form: any;
    basePath: string;
    journeyIndex: number;
    journey: any;
    onAddJourney: (reversedJourney: any) => void;
    onSetActiveJourney: (index: number) => void;
    onRecalculateJobTotal?: () => void;
}

// Utility function to create a new address without ID from an existing address
const createNewAddressFromExisting = (existingAddress: any, feedName: string) => {
    const { id, ...addressWithoutId } = existingAddress;
    return {
        ...addressWithoutId,
        feedName,
        // Reset dates for new addresses
        arrivalDate: null,
        departureDate: null,
        // Set passengers to 0 for destination and return destination addresses
        passengers: feedName.toLowerCase().includes('destination') ? 0 : (addressWithoutId.passengers || 0)
    };
};

// Utility function to create a new movement without ID from an existing movement
const createNewMovementFromExisting = (existingMovement: any) => {
    const { id, ...movementWithoutId } = existingMovement;
    return {
        ...movementWithoutId,
        // Ensure all required fields are present
        vehicleTypeId: movementWithoutId.vehicleTypeId || "",
        price: movementWithoutId.price || 0,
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

export default function JourneyDetails({
    form,
    basePath,
    journeyIndex,
    journey,
    onAddJourney,
    onSetActiveJourney,
    onRecalculateJobTotal
}: journeyDetailsProps) {
    const [isMovementSheetOpen, setIsMovementSheetOpen] = useState(false);
    const [currentMovementIndex, setCurrentMovementIndex] = useState<number | null>(null);
    const [isNewMovement, setIsNewMovement] = useState(false);
    const [originalMovementData, setOriginalMovementData] = useState<Movement | null>(null);

    // Calculate total passengers for main journey
    const calculateTotalPassengers = () => {
        const collectionPassengers = journey.collection?.passengers || 0;
        const destinationPassengers = journey.destination?.passengers || 0;
        const stopsPassengers = (journey.stops || []).reduce((total: number, stop: any) => {
            return total + Number(stop.passengers || 0);
        }, 0);

        return Number(collectionPassengers) + Number(destinationPassengers) + Number(stopsPassengers);
    };

    // Calculate total return passengers
    const calculateTotalReturnPassengers = () => {
        const returnCollectionPassengers = journey.returnCollection?.passengers || 0;
        const returnDestinationPassengers = journey.returnDestination?.passengers || 0;
        const returnStopsPassengers = (journey.returnStops || []).reduce((total: number, stop: any) => {
            return total + Number(stop.passengers || 0);
        }, 0);

        return Number(returnCollectionPassengers) + Number(returnDestinationPassengers) + Number(returnStopsPassengers);
    };

    const handleAddStop = (journeyIndex: number) => {
        const currentStops = form.getValues(`journeys.${journeyIndex}.stops`) || [];
        form.setValue(`journeys.${journeyIndex}.stops`, [
            ...currentStops,
            createNewAddress({ feedName: "Stop" })
        ], { shouldDirty: true });
    };

    const handleAddReturnStop = (journeyIndex: number) => {
        const currentReturnStops = form.getValues(`journeys.${journeyIndex}.returnStops`) || [];
        form.setValue(`journeys.${journeyIndex}.returnStops`, [
            ...currentReturnStops,
            createNewAddress({ feedName: "Stop" })
        ], { shouldDirty: true });
    };

    const handleReturnChange = (journeyIndex: number, value: string) => {
        if (value === "none") {
            // No return
            form.setValue(`journeys.${journeyIndex}.return`, false, { shouldDirty: true });
        } else if (value === "vehicleToStay") {
            // Vehicle to Stay
            form.setValue(`journeys.${journeyIndex}.return`, true, { shouldDirty: true });
        } else if (value === "separateReturn") {
            // Separate Return - create a new journey with reversed addresses
            const currentJourney = form.getValues(`journeys.${journeyIndex}`);

            // Generate name for return journey
            const currentName = currentJourney.name || "";
            const returnName = currentName.toLowerCase().includes("return")
                ? currentName
                : `${currentName} (return)`;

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

            // Create reversed journey with NEW addresses (without IDs) and calculated totals
            const reversedJourney = {
                collection: createNewAddressFromExisting(currentJourney.destination, "Collection"), // collection becomes destination
                stops: currentJourney.stops ? currentJourney.stops.map((stop: any) =>
                    createNewAddressFromExisting(stop, "Stop")
                ).reverse() : [], // reverse stops and create new addresses
                destination: createNewAddressFromExisting(currentJourney.collection, "Destination"), // destination becomes collection
                return: false,
                flightNumber: currentJourney.flightNumber || '',
                isFlightEnabled: currentJourney.isFlightEnabled || false,
                name: returnName, // Set the return journey name
                movements: copiedMovements, // Copy movements with calculated totals
                totalPrice: journeyTotalPrice, // Set calculated total price
            };

            // Keep current journey with no return
            form.setValue(`journeys.${journeyIndex}.return`, false, { shouldDirty: true });

            // Add the reversed journey
            onAddJourney(reversedJourney);

            // Recalculate job total after adding new journey
            handleRecalculateTotalPrice();
        }
    };

    const handleRemoveReturn = (journeyIndex: number) => {
        form.setValue(`journeys.${journeyIndex}.return`, false, { shouldDirty: true });
        // Clear return-related data to ensure form is marked as dirty
        form.setValue(`journeys.${journeyIndex}.returnCollection`, undefined, { shouldDirty: true });
        form.setValue(`journeys.${journeyIndex}.returnDestination`, undefined, { shouldDirty: true });
        form.setValue(`journeys.${journeyIndex}.returnStops`, [], { shouldDirty: true });
    };

    // movements handlers
    const handleAddMovement = () => {
        const movements = form.getValues(`${basePath}.movements`) || [];
        const newMovementIndex = movements.length;

        // Add empty movement to form array
        const newMovement: Movement = {
            vehicleTypeId: "",
            price: 0,
            vat: "income", // Default to Zero Rated Income
            totalVatPrice: 0,
            totalPrice: 0
        };

        form.setValue(`${basePath}.movements`, [...movements, newMovement], { shouldDirty: true });

        // Track that this is a new movement
        setCurrentMovementIndex(newMovementIndex);
        setIsNewMovement(true);
        setOriginalMovementData(null);
        setIsMovementSheetOpen(true);
    };

    const handleEditMovement = (index: number) => {
        const movements = form.getValues(`${basePath}.movements`) || [];
        const movement = movements[index];

        // Store original data for potential revert
        setOriginalMovementData({ ...movement });
        setCurrentMovementIndex(index);
        setIsNewMovement(false);
        setIsMovementSheetOpen(true);
    };

    const handleDeleteMovement = (index: number) => {
        const movements = form.getValues(`${basePath}.movements`) || [];
        const updatedMovement = movements.filter((_: any, i: number) => i !== index);
        form.setValue(`${basePath}.movements`, updatedMovement, { shouldDirty: true });

        // Recalculate totals after deletion
        handleRecalculateJourneyTotalPrice();
        handleRecalculateTotalPrice();
    };

    const handleRecalculateTotalPrice = () => {
        if (onRecalculateJobTotal) {
            onRecalculateJobTotal();
        } else {
            const journeys = form.getValues("journeys") || [];
            const totalJobPrice = journeys.reduce((sum: number, journey: any) => {
                return sum + (parseFloat(journey.totalPrice) || 0);
            }, 0);
            form.setValue("totalPrice", totalJobPrice, { shouldDirty: true });
        }
    };

    const handleRecalculateJourneyTotalPrice = () => {
        const movements = form.getValues(`${basePath}.movements`) || [];
        const totalPrice = movements.reduce((sum: number, movement: Movement) => {
            return sum + (movement.totalPrice || 0);
        }, 0);
        form.setValue(`${basePath}.totalPrice`, totalPrice, { shouldDirty: true });
    };

    const handleSaveMovement = async () => {
        if (currentMovementIndex === null) return;

        // Trigger validation for the specific movement
        const movementPath = `${basePath}.movements.${currentMovementIndex}`;
        const isValid = await form.trigger([
            `${movementPath}.vehicleTypeId`,
            `${movementPath}.price`,
            `${movementPath}.vat`,
            `${movementPath}.vatType`,
            `${movementPath}.totalPrice`,
        ]);

        if (!isValid) {
            return; // Keep sheet open to show validation errors
        }

        // Recalculate totals
        handleRecalculateJourneyTotalPrice();
        handleRecalculateTotalPrice();

        // Close sheet and reset state
        setIsMovementSheetOpen(false);
        setCurrentMovementIndex(null);
        setIsNewMovement(false);
        setOriginalMovementData(null);
    };

    const handleCancelMovement = () => {
        if (currentMovementIndex === null) return;

        if (isNewMovement) {
            // Remove the newly added movement
            const movements = form.getValues(`${basePath}.movements`) || [];
            const updatedMovement = movements.filter((_: any, i: number) => i !== currentMovementIndex);
            form.setValue(`${basePath}.movements`, updatedMovement, { shouldDirty: true });

            // Recalculate totals after removing new movement
            handleRecalculateJourneyTotalPrice();
            handleRecalculateTotalPrice();
        } else if (originalMovementData) {
            // Revert to original data
            form.setValue(`${basePath}.movements.${currentMovementIndex}`, originalMovementData, { shouldDirty: true });

            // Recalculate totals after reverting
            handleRecalculateJourneyTotalPrice();
            handleRecalculateTotalPrice();
        }

        // Close sheet and reset state
        setIsMovementSheetOpen(false);
        setCurrentMovementIndex(null);
        setIsNewMovement(false);
        setOriginalMovementData(null);
    };

    // Get movement from form
    const movements = form.watch(`${basePath}.movements`) || [];

    return (
        <section>
            <article>
                <JourneyDetailsTable
                    form={form}
                    path={basePath}
                    collection={journey.collection}
                    stops={journey.stops || []}
                    destination={journey.destination}
                />

                <div className="flex justify-between my-5">
                    <div className="flex gap-3">
                        <Button
                            type="button"
                            variant="ghost"
                            id="date"
                            className="justify-between text-primary font-semibold"
                            onClick={() => handleAddStop(journeyIndex)}
                        >
                            Add Stop
                            <PlusCircleIcon />
                        </Button>
                        {!journey.return && (
                            <FormField
                                control={form.control}
                                name={`${basePath}.return`}
                                render={({ field }) => (
                                    <>
                                        <FormItem>
                                            <FormControl>
                                                <div className="flex gap-2 items-center">
                                                    <Label className="mb-0">Add Return</Label>
                                                    <Select
                                                        value={field.value ? "vehicleToStay" : "none"}
                                                        onValueChange={(value) => handleReturnChange(journeyIndex, value)}
                                                    >
                                                        <SelectTrigger className="w-[180px]">
                                                            <SelectValue placeholder="Select option" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="vehicleToStay">🚗 Vehicle to Stay</SelectItem>
                                                            <SelectItem value="separateReturn">🔄 Separate Return</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                            </FormControl>
                                        </FormItem>
                                    </>
                                )}
                            />
                        )}
                    </div>
                    <p className="text-sm text-gray-600">
                        <span className="font-medium">No. of PAX: </span>
                        <span className="font-semibold text-primary">
                            {calculateTotalPassengers()}
                        </span>
                    </p>
                </div>

                {/* Map for main journey */}
                <div className="mb-10">
                    <MapView
                        className="h-[300px]"
                        addresses={[
                            journey.collection,
                            ...(journey.stops || []),
                            journey.destination,
                        ]}
                    />
                </div>

                {journey.return && (
                    <div className="mt-10">
                        <div className="flex gap-3  justify-between items-center">
                            <PageHeading heading="Return Journey" />
                            <Button type="button" onClick={() => handleRemoveReturn(journeyIndex)} variant="ghost" className="text-base font-medium cursor-pointer hover:bg-gray-50 text-red-500"> <TrashIcon /> Delete </Button>
                        </div>
                        <div className="mb-5" />
                        <JourneyDetailsTable
                            form={form}
                            path={basePath}
                            collection={journey.collection}
                            stops={journey.stops || []}
                            destination={journey.destination}
                            isReturn={true}
                            returnCollection={journey.returnCollection}
                            returnStops={journey.returnStops || []}
                            returnDestination={journey.returnDestination}
                        />

                        <div className="flex justify-between items-center gap-3 my-5">
                            <Button
                                type="button"
                                variant="ghost"
                                id="date"
                                className="justify-between text-primary font-semibold"
                                onClick={() => handleAddReturnStop(journeyIndex)}
                            >
                                Add Stop
                                <PlusCircleIcon />
                            </Button>
                            <p className="text-sm text-gray-600">
                                <span className="font-medium">No. of Return PAX: </span>
                                <span className="font-semibold text-primary">
                                    {calculateTotalReturnPassengers()}
                                </span>
                            </p>
                        </div>

                        {/* Map for return journey */}
                        <div className="mb-10">
                            <MapView
                                className="h-[300px]"
                                addresses={[
                                    journey.returnCollection,
                                    ...(journey.returnStops || []),
                                    journey.returnDestination,
                                ]}
                            />
                        </div>
                    </div>
                )}

                {/* movements Table */}
                <MovementSection
                    form={form}
                    path={basePath}
                    movements={movements}
                    onAddMovement={handleAddMovement}
                    onEditMovement={handleEditMovement}
                    onDeleteMovement={handleDeleteMovement}
                />

                {/* movements Form Sheet */}
                <MovementFormSheet
                    open={isMovementSheetOpen}
                    onOpenChange={handleCancelMovement}
                    form={form}
                    basePath={basePath}
                    movementIndex={currentMovementIndex !== null ? currentMovementIndex : undefined}
                    onSave={handleSaveMovement}
                    isEdit={!isNewMovement}
                />
            </article>
        </section>
    );
}