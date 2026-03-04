import { PenSquareIcon, PlusIcon, TrashIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { FormField } from "~/components/ui/form";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useDrivers } from "~/hooks/queries/use-drivers";
import { useBookingById } from "~/hooks/queries/use-jobs";
import { useVehicleTypes } from "~/hooks/queries/use-vehicle-types";
import { useVehicles } from "~/hooks/queries/use-vehicles";
import type { Driver } from "~/types/entities/drivers";
import type { Vehicle } from "~/types/entities/vehicles";
import AssignableMovementSection from "./AssignableMovementSection";

interface Movement {
    id: number;
    vehicleTypeId: string;
    vehicleId?: string;
    driverId?: string;
    price: number;
    vat: string;
    status: string;
    totalVatPrice: number;
    totalPrice: number;
}

interface MovementSectionProps {
    movements: Movement[];
    onAddMovement: () => void;
    onEditMovement: (index: number) => void;
    onDeleteMovement: (index: number) => void;
    form: any;
    path: string;
}

interface MovementAssignment {
    vehicle: Vehicle | null;
    driver: Driver | null;
}

export default function MovementSection({
    movements,
    onAddMovement,
    onEditMovement,
    onDeleteMovement,
    form,
    path,
}: MovementSectionProps) {
    const params = useParams();
    const bookingId = params?.jobId as string;

    const { data: vehicleTypes } = useVehicleTypes();
    const { data: booking } = useBookingById(bookingId);
    const { data: vehiclesData } = useVehicles({});
    const { data: driversData } = useDrivers({});
    const [hasInitialized, setHasInitialized] = useState(false);

    const allVehicles = vehiclesData?.data ?? [];
    const allDrivers = driversData?.data ?? [];

    const [assignments, setAssignments] = useState<Record<number, MovementAssignment>>({});
    const [movementStatuses, setMovementStatuses] = useState<Record<number, string>>({});
    const isLoading = !vehiclesData || !driversData;


    const handleAssignVehicle = (movementId: number, vehicle: Vehicle | null) => {
        setAssignments((prev) => ({
            ...prev,
            [movementId]: {
                vehicle,
                driver: prev[movementId]?.driver ?? null,
            },
        }));
    };

    const handleAssignDriver = (movementId: number, driver: Driver | null) => {
        setAssignments((prev) => ({
            ...prev,
            [movementId]: {
                vehicle: prev[movementId]?.vehicle ?? null,
                driver,
            },
        }));
    };

    // Function to handle movement updates from child component
    const handleMovementUpdate = (movementId: number, newStatus: string, updatedMovement: any) => {

        // Update the movement status immediately
        setMovementStatuses(prev => ({
            ...prev,
            [movementId]: newStatus
        }));

        // Update assignments based on the updated movement data
        if (updatedMovement) {
            const vehicle = allVehicles.find((v) => v.id === updatedMovement.vehicleId) ?? null;
            const driver = allDrivers.find((d) => d.id === updatedMovement.driverId) ?? null;

            setAssignments(prev => ({
                ...prev,
                [movementId]: { vehicle, driver }
            }));
        }
    };

    useEffect(() => {
        if (!hasInitialized || movements.length === 0) return;

        setAssignments(prev => {
            const updated = { ...prev };

            movements.forEach(movement => {
                const driver = allDrivers.find(d => d.id === movement.driverId) ?? null;
                const vehicle = allVehicles.find(v => v.id === movement.vehicleId) ?? null;

                // Only update if changed
                if (
                    prev[movement.id]?.driver?.id !== driver?.id ||
                    prev[movement.id]?.vehicle?.id !== vehicle?.id
                ) {
                    updated[movement.id] = { driver, vehicle };
                }
            });

            return updated;
        });

        setMovementStatuses(prev => {
            const updated = { ...prev };

            movements.forEach(movement => {
                if (prev[movement.id] !== movement.status) {
                    updated[movement.id] = movement.status;
                }
            });

            return updated;
        });
    }, [movements, allDrivers, allVehicles, hasInitialized]);

    const currencySign = useOperatorCurrencySign();

    return (
        <div className="mt-10">
            <div className="mb-6 flex items-center justify-between">
                <h3 className="text-lg font-semibold">Movements</h3>
                <FormField
                    control={form.control}
                    name={`${path}.movements`}
                    render={({ fieldState }) => (
                        <div className="flex flex-col">
                            <Button
                                type="button"
                                variant="ghost"
                                className={`text-primary ${fieldState.error ? 'border-2 border-red-500 rounded' : ''
                                    }`}
                                onClick={onAddMovement}
                            >
                                <PlusIcon className="mr-2 h-6 w-6" />
                                Add Movement
                            </Button>
                            {fieldState.error && (
                                <span className="text-red-500 text-sm mt-1">
                                    {fieldState.error.message}
                                </span>
                            )}
                        </div>
                    )}
                />
            </div>

            {movements.length === 0 ? (
                <div className="rounded-lg border p-8 text-center text-gray-500">No movements added yet</div>
            ) : (
                <div className="space-y-6">
                    {movements.map((movement, index) => (
                        <div key={movement.id} className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h4 className="text-md font-medium">Movement {index + 1}</h4>
                            </div>

                            <div className="overflow-hidden rounded-lg border">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-100 hover:bg-slate-100">
                                            <TableHead className="text-gray-600 bg-slate-100 font-semibold border-r">Vehicle Type</TableHead>
                                            <TableHead className="text-gray-600 bg-slate-100 font-semibold border-r">Price ({currencySign})</TableHead>
                                            <TableHead className="text-gray-600 bg-slate-100 font-semibold border-r">VAT</TableHead>
                                            <TableHead className="text-gray-600 bg-slate-100 font-semibold border-r">Total</TableHead>
                                            <TableHead className="text-gray-600 bg-slate-100 font-semibold"></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody className="bg-white">
                                        <TableRow className="hover:bg-gray-50">
                                            <TableCell className="w-[30%] border-r font-medium">
                                                {vehicleTypes?.find((vt) => vt.id === movement.vehicleTypeId)?.name || "Unknown"}
                                            </TableCell>
                                            <TableCell className="w-[20%] border-r text-center">{
                                                (() => {
                                                    const price = typeof movement.price === 'string' ? parseFloat(movement.price) : movement.price;
                                                    return (price && !isNaN(price)) ? price.toFixed(2) : '0.00';
                                                })()
                                            }</TableCell>
                                            <TableCell className="border-r w-[24%] text-center">
                                                {(() => {
                                                    switch (movement.vat) {
                                                        case "20":
                                                            return "20%";
                                                        case "5":
                                                            return "5%";
                                                        case "exempt":
                                                            return "Exempt";
                                                        case "no":
                                                            return "No VAT";
                                                        case "goodsIncome":
                                                            return "Zero Rated EC Goods";
                                                        case "service":
                                                            return "Zero Rated EC Services";
                                                        case "income":
                                                            return "Zero Rated Income";
                                                        default:
                                                            return movement.vat || "No VAT";
                                                    }
                                                })()}
                                            </TableCell>
                                            <TableCell className="w-[20%] border-r text-center font-medium">{movement.totalPrice?.toFixed(2)}</TableCell>
                                            <TableCell className="w-20 pl-6 font-medium">
                                                <div className="flex flex-col">
                                                    <Button type="button" variant="ghost" size="sm" onClick={() => onDeleteMovement(index)} className="h-10 w-10 p-0">
                                                        <TrashIcon className="h-6 w-6" />
                                                    </Button>
                                                    <Button type="button" variant="ghost" size="sm" onClick={() => onEditMovement(index)} className="h-10 w-10 p-0">
                                                        <PenSquareIcon className="h-6 w-6" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    </TableBody>
                                </Table>
                            </div>
                            {booking?.bookingStatus === "Confirmed" && (
                                <AssignableMovementSection
                                    movementId={movement.id}
                                    movementStatus={movementStatuses[movement.id] || movement.status}
                                    selectedVehicle={assignments[movement.id]?.vehicle ?? null}
                                    selectedDriver={assignments[movement.id]?.driver ?? null}
                                    onAssignVehicle={handleAssignVehicle}
                                    onAssignDriver={handleAssignDriver}
                                    onMovementUpdate={handleMovementUpdate}
                                    loading={isLoading}
                                />
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}