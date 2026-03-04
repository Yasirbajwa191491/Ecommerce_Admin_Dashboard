import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/button";
import { DateTimePicker } from "~/components/ui/date-time-picker";
import { FormControl, FormField, FormItem } from "~/components/ui/form";
import { TableCell, TableRow } from "~/components/ui/table";
import { useOperatorTimezone } from "~/hooks/queries/use-auth";
import AddressInput from "../../shared/AddressInput";
import PassengerDialog from "./PassengerDialog";
import PassengerCell from "./components/PassengerCell";
import PositionCell from "./components/PositionCell";
import TimeCalculationButtons from "./components/TimeCalculationButtons";
import { useJourneyCalculations } from "./hooks/useJourneyCalculations";
import { getJourneyImentndexFromPath } from "./utils/journeyCalculationUtils";

// Extracted DateTimeField component
const DateTimeField = ({ name, control, form, operatorTimeZone }: { name: string, control: any, form: any, operatorTimeZone: string }) => (
    <FormField
        control={control}
        name={name}
        render={({ field: formField, fieldState }) => (
            <FormItem>
                <FormControl>
                    <div className="flex gap-2 items-center">
                        <DateTimePicker
                            className="flex flex-row"
                            value={formField.value}
                            onChange={(date) => {
                                formField.onChange(date);
                                form.trigger(name);
                            }}
                            operatorTimeZone={operatorTimeZone}
                            mode="datetime"
                            label={undefined}
                            required
                            aria-invalid={!!fieldState.error}
                        />
                    </div>
                </FormControl>
            </FormItem>
        )}
    />
);

interface JourneyDetailsTableRowProps {
    form: any;
    path: string;
    row: any;
}

export default function JourneyDetailsTableRow({
    form,
    path,
    row
}: JourneyDetailsTableRowProps) {
    const [isPassengerDialogOpen, setIsPassengerDialogOpen] = useState(false);

    // Extract position type checks
    const operatorTimeZone = useOperatorTimezone();
    const label = row?.label?.toLowerCase();
    const isCollection = label === 'collection';
    const isDestination = label === 'destination';
    const isReturnCollection = label === 'return collection';
    const isReturnDestination = label === 'return destination';

    // Use extracted hook for calculations
    const {
        isCalculating,
        handleCollectionClick,
        handleDestinationClick,
        handleReturnCollectionClick,
        handleReturnDestinationClick,
    } = useJourneyCalculations(form, path);

    // Get current passenger count from form
    const currentPassengers = form.watch(`${path}.passengers`);
    // Convert 0, null, or undefined to 0 for calculations, but keep the original value for display
    const displayPassengers = currentPassengers === null || currentPassengers === undefined ? null : currentPassengers;

    // Check if icons should be clickable
    const collectionDepartureDate = form.watch(`${path}.departureDate`);
    const destinationArrivalDate = form.watch(`${path}.arrivalDate`);

    const isCollectionClickable = isCollection && collectionDepartureDate && form.watch(`${path}.latitude`) && form.watch(`${path}.longitude`);
    const isDestinationClickable = isDestination && destinationArrivalDate && form.watch(`${path}.latitude`) && form.watch(`${path}.longitude`);
    const isReturnCollectionClickable = isReturnCollection && collectionDepartureDate && form.watch(`${path}.latitude`) && form.watch(`${path}.longitude`);
    const isReturnDestinationClickable = isReturnDestination && destinationArrivalDate && form.watch(`${path}.latitude`) && form.watch(`${path}.longitude`);

    // Simplified handlers
    const handlePassengerSave = () => {
        // Form is handled by FormField
    };

    const handleAddPassengers = () => {
        setIsPassengerDialogOpen(true);
    };

    const handleDeleteStop = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        const journeyIndex = getJourneyImentndexFromPath(path);
        if (journeyIndex === null) {
            return;
        }

        const pathParts = path.split('.');


        if (pathParts.includes('returnStops')) {
            // Handle return stop deletion
            const lastPart = pathParts[pathParts.length - 1];
            if (lastPart) {
                const stopIndex = parseInt(lastPart, 10);
                if (!isNaN(stopIndex)) {
                    const currentReturnStops = form.getValues(`journeys.${journeyIndex}.returnStops`) || [];

                    const updatedReturnStops = currentReturnStops.filter((_: any, i: number) => i !== stopIndex);

                    form.setValue(`journeys.${journeyIndex}.returnStops`, updatedReturnStops, { shouldDirty: true });

                    // Trigger form validation and updates
                    setTimeout(() => {
                        form.trigger(`journeys.${journeyIndex}.returnStops`);
                        form.trigger(); // Trigger entire form to update dependencies
                    }, 0);
                } else {
                }
            }
        } else if (pathParts.includes('stops')) {
            // Handle main stop deletion
            const lastPart = pathParts[pathParts.length - 1];
            if (lastPart) {
                const stopIndex = parseInt(lastPart, 10);
                if (!isNaN(stopIndex)) {
                    const currentStops = form.getValues(`journeys.${journeyIndex}.stops`) || [];

                    const updatedStops = currentStops.filter((_: any, i: number) => i !== stopIndex);

                    form.setValue(`journeys.${journeyIndex}.stops`, updatedStops, { shouldDirty: true });

                    // Trigger form validation and updates
                    setTimeout(() => {
                        form.trigger(`journeys.${journeyIndex}.stops`);
                        form.trigger(); // Trigger entire form to update dependencies
                    }, 0);
                } else {
                }
            }
        } else {
        }
    };

    return (
        <>
            <TableRow className="min-h-[80px] hover:bg-gray-50">
                {/* Icon Cell */}
                <TableCell className="border-r border-gray-200 font-medium pl-5">
                    {row.icon}
                </TableCell>

                {/* Position Cell */}
                <TableCell className="border-r border-gray-200 h-[60px] p-0 w-20">
                    <PositionCell
                        isReturnCollection={isReturnCollection}
                        isReturnDestination={isReturnDestination}
                        label={row.label}
                        isCollection={isCollection}
                        isDestination={isDestination}
                    />
                </TableCell>

                {/* Address Cell */}
                <TableCell className="border-r border-gray-200">
                    <AddressInput path={`${path}`} />
                </TableCell>

                {/* Date/Time Cell */}
                <TableCell className="border-r border-gray-200">
                    <section className="flex gap-2">
                        <article>
                            {/* Arrival Date with conditional buttons */}
                            <div className="flex gap-2">
                                <DateTimeField
                                    name={`${path}.arrivalDate`}
                                    control={form.control}
                                    form={form}
                                    operatorTimeZone={operatorTimeZone}
                                />
                                {/* Show buttons only for destination and returnDestination on arrivalDate */}
                                {(isDestination || isReturnDestination) && (
                                    <TimeCalculationButtons
                                        isCollection={isCollection}
                                        isDestination={isDestination}
                                        isReturnCollection={isReturnCollection}
                                        isReturnDestination={isReturnDestination}
                                        isCalculating={isCalculating}
                                        isCollectionClickable={isCollectionClickable}
                                        isDestinationClickable={isDestinationClickable}
                                        isReturnCollectionClickable={isReturnCollectionClickable}
                                        isReturnDestinationClickable={isReturnDestinationClickable}
                                        onCollectionClick={handleCollectionClick}
                                        onDestinationClick={handleDestinationClick}
                                        onReturnCollectionClick={handleReturnCollectionClick}
                                        onReturnDestinationClick={handleReturnDestinationClick}
                                    />
                                )}
                            </div>

                            <div className="my-0.5 w-full" />

                            {/* Departure Date with conditional buttons */}
                            <div className="flex gap-2">
                                <DateTimeField
                                    name={`${path}.departureDate`}
                                    control={form.control}
                                    form={form}
                                    operatorTimeZone={operatorTimeZone}
                                />
                                {/* Show buttons only for collection and returnCollection on departureDate */}
                                {(isCollection || isReturnCollection) && (
                                    <TimeCalculationButtons
                                        isCollection={isCollection}
                                        isDestination={isDestination}
                                        isReturnCollection={isReturnCollection}
                                        isReturnDestination={isReturnDestination}
                                        isCalculating={isCalculating}
                                        isCollectionClickable={isCollectionClickable}
                                        isDestinationClickable={isDestinationClickable}
                                        isReturnCollectionClickable={isReturnCollectionClickable}
                                        isReturnDestinationClickable={isReturnDestinationClickable}
                                        onCollectionClick={handleCollectionClick}
                                        onDestinationClick={handleDestinationClick}
                                        onReturnCollectionClick={handleReturnCollectionClick}
                                        onReturnDestinationClick={handleReturnDestinationClick}
                                    />
                                )}

                            </div>
                        </article>
                    </section>
                </TableCell>

                {/* Passenger Cell */}
                <TableCell className="border-r border-gray-200">
                    {
                        (!isDestination && !isReturnDestination) && (
                            <FormField
                                control={form.control}
                                name={`${path}.passengers`}
                                render={({ fieldState }) => (
                                    <div className={`${fieldState.error ? 'border-2 border-red-500 rounded' : ''}`}>
                                        {
                                            <PassengerCell
                                                currentPassengers={displayPassengers}
                                                onAddPassengers={handleAddPassengers}
                                            />
                                        }
                                    </div>
                                )}
                            />
                        )
                    }
                </TableCell>

                {/* Actions Cell */}
                <TableCell>
                    <div className="flex justify-center">
                        {row.label.includes("Stop") && (
                            <Button variant="ghost" size="icon" onClick={handleDeleteStop}>
                                <Trash2 />
                            </Button>
                        )}
                    </div>
                </TableCell>
            </TableRow>

            {/* Passenger Dialog */}
            <PassengerDialog
                open={isPassengerDialogOpen}
                onOpenChange={setIsPassengerDialogOpen}
                form={form}
                path={path}
                onSave={handlePassengerSave}
            />
        </>
    );
}