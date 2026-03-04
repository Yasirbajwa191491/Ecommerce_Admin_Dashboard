"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";
import {
    Form,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "~/components/ui/form";

import { VehicleComboBox } from "~/components/features/shared/AssignVehicleComboBox";
import { DriverComboBox } from "~/components/features/shared/DriverComboBox";

import { useDrivers } from "~/hooks/queries/use-drivers";
import { useBulkAssignMovements } from "~/hooks/queries/use-operations";
import { useVehicles } from "~/hooks/queries/use-vehicles";

import type { Driver } from "~/types/entities/drivers";
import type { Vehicle } from "~/types/entities/vehicles";

const driverSchema = z.object({
    driver: z.string().nonempty("Please select a driver"),
});

const vehicleSchema = z.object({
    vehicle: z.string().nonempty("Please select a vehicle"),
});

type BulkAllocateModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    type: "driver" | "vehicle";
    selectedMovements: number[];
    onSuccess?: () => void;
};

export default function BulkAllocateModal({
    open,
    onOpenChange,
    type,
    selectedMovements,
    onSuccess,
}: BulkAllocateModalProps) {
    const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
    const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);

    const { data: driversData } = useDrivers();
    const { data: vehiclesData } = useVehicles();
    const bulkAssignMovement = useBulkAssignMovements(() => {
        onSuccess?.();
        onOpenChange(false);
    });

    const driverForm = useForm({
        resolver: zodResolver(driverSchema),
        defaultValues: { driver: "" },
    });

    const vehicleForm = useForm({
        resolver: zodResolver(vehicleSchema),
        defaultValues: { vehicle: "" },
    });

    useEffect(() => {
        if (open) {
            driverForm.reset();
            vehicleForm.reset();
            setSelectedDriver(null);
            setSelectedVehicle(null);
        }
    }, [open]);

    const handleSubmit = async (values: { driver?: string; vehicle?: string }) => {
        if (!selectedMovements.length) {
            toast.error("No movements selected");
            return;
        }

        const entityId = values.driver || values.vehicle;
        const entityType = values.driver ? "driver" : "vehicle";
        const entityList =
            entityType === "driver"
                ? driversData?.data ?? []
                : vehiclesData?.data ?? [];

        const selectedEntity = entityList.find(
            (e: Driver | Vehicle) => String(e.id) === entityId
        );

        if (!selectedEntity) {
            toast.error(`Selected ${entityType} not found`);
            return;
        }

        try {
            await bulkAssignMovement.mutateAsync({
                movementIds: selectedMovements,
                driverId: values.driver,
                vehicleId: values.vehicle,
            });

            const name =
                entityType === "driver"
                    ? `${(selectedEntity as Driver).firstName} ${(selectedEntity as Driver).lastName}`.trim()
                    : (selectedEntity as Vehicle).vehicleName ||
                    (selectedEntity as Vehicle).registrationNumber;

            toast.success(
                `Successfully assigned ${name} to ${selectedMovements.length} movement${selectedMovements.length > 1 ? "s" : ""
                }`
            );
        } catch (error) {
            console.error("Bulk assignment error:", error);
            toast.error(`Failed to assign ${entityType}`);
        }
    };

    const isLoading = bulkAssignMovement.isPending;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Bulk Assign {type === "driver" ? "Driver" : "Vehicle"}</DialogTitle>
                    <p className="text-sm text-muted-foreground">
                        Assign a {type} to {selectedMovements.length} selected movement
                        {selectedMovements.length > 1 ? "s" : ""}
                    </p>
                </DialogHeader>

                {type === "driver" ? (
                    <Form {...driverForm}>
                        <form
                            onSubmit={driverForm.handleSubmit(handleSubmit)}
                            className="space-y-4"
                        >
                            <FormField
                                control={driverForm.control}
                                name="driver"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Select Driver</FormLabel>
                                        <DriverComboBox
                                            value={selectedDriver}
                                            onChange={(driver) => {
                                                setSelectedDriver(driver);
                                                field.onChange(driver?.id ? String(driver.id) : "");
                                            }}
                                            placeholder="Choose a driver..."
                                        />
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => onOpenChange(false)}
                                    disabled={isLoading}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={isLoading}>
                                    {isLoading ? "Assigning..." : "Assign Driver"}
                                </Button>
                            </div>
                        </form>
                    </Form>
                ) : (
                    <Form {...vehicleForm}>
                        <form
                            onSubmit={vehicleForm.handleSubmit(handleSubmit)}
                            className="space-y-4"
                        >
                            <FormField
                                control={vehicleForm.control}
                                name="vehicle"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Select Vehicle</FormLabel>
                                        <VehicleComboBox
                                            value={selectedVehicle}
                                            onChange={(vehicle) => {
                                                setSelectedVehicle(vehicle);
                                                field.onChange(vehicle?.id ? String(vehicle.id) : "");
                                            }}
                                            placeholder="Choose a vehicle..."
                                        />
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => onOpenChange(false)}
                                    disabled={isLoading}
                                >
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={isLoading}>
                                    {isLoading ? "Assigning..." : "Assign Vehicle"}
                                </Button>
                            </div>
                        </form>
                    </Form>
                )}
            </DialogContent>
        </Dialog>
    );
}