"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "~/components/ui/dialog";
import {
    Form,
    FormField,
    FormItem,
    FormMessage,
} from "~/components/ui/form";
import { Label } from "~/components/ui/label";

import { VehicleComboBox } from "~/components/features/shared/AssignVehicleComboBox";
import { DriverComboBox } from "~/components/features/shared/DriverComboBox";
import { Textarea } from "~/components/ui/textarea";
import UnassignDriverConfirmModal from "./UnassignDriverConfirmModal";

import { useDrivers } from "~/hooks/queries/use-drivers";
import { useVehicleClasses } from "~/hooks/queries/use-vehicle-classes";
import { useVehicles } from "~/hooks/queries/use-vehicles";

import { useAssignMovement } from "~/hooks/queries/use-operations";
import type { Driver } from "~/types/entities/drivers";
import type { Vehicle } from "~/types/entities/vehicles";

// Props
type AssignEntityModalProps = {
    type: "driver" | "vehicle";
    data: any;
    onSave: (data: any) => void;
    movementId: number;
    trigger: React.ReactNode;
    disabled?: boolean; // NEW PROP
};

export default function AssignEntityModal({
    type,
    data,
    onSave,
    movementId,
    trigger,
    disabled = false, // NEW PROP WITH DEFAULT
}: AssignEntityModalProps) {
    const [open, setOpen] = useState(false);
    const [showUnassignConfirm, setShowUnassignConfirm] = useState(false);
    const assignMovement = useAssignMovement();
    // const { data: vehicleClasses } = useVehicleClasses();
    const { data: vehicleClasses, isLoading: loadingVehicleClasses } = useVehicleClasses();

    const isEditing = useMemo(() => {
        return type === "driver" ? !!data?.driver : !!data?.vehicle;
    }, [type, data]);
    const { data: driverData, isLoading: loadingDrivers } = useDrivers();
    const { data: vehicleData, isLoading: loadingVehicles } = useVehicles();
    // Dynamic schemas
    const driverSchema = useMemo(() => {
        return z.object({
            driver: isEditing
                ? z.string()
                : z.string().nonempty("Please select a driver"),
            notes: z.string().max(500, "Notes must be 500 characters or fewer").optional(),
        });
    }, [isEditing]);

    const getVehicleClassName = (vehicleClassId: string | null | undefined) => {
        if (!vehicleClassId || !vehicleClasses || vehicleClasses.length === 0) {
            return "Unknown";
        }
        const found = vehicleClasses.find(vc => vc.id === vehicleClassId);
        return found?.name || "Unknown";
    };
    const vehicleSchema = useMemo(() => {
        return z.object({
            vehicle: isEditing
                ? z.string()
                : z.string().nonempty("Please select a vehicle"),
        });
    }, [isEditing]);

    const driverForm = useForm({
        resolver: zodResolver(driverSchema),
        defaultValues: { driver: "", notes: "" },
    });

    const vehicleForm = useForm({
        resolver: zodResolver(vehicleSchema),
        defaultValues: { vehicle: "" },
    });

    useEffect(() => {
        if (open) {
            if (type === "driver") {
                driverForm.reset(data || { driver: "", notes: "" });
            } else {
                vehicleForm.reset(data || { vehicle: "" });
            }
        }
    }, [open, data, type, driverForm, vehicleForm]);

    const handleDriverSubmit = (values: any) => {
        const isCleared = !values.driver?.trim();

        if (isCleared) {
            onSave(null);
            toast.success("Driver Removed");
        } else {
            const driverList = Array.isArray(driverData?.data) ? driverData.data : [];
            const selectedDriver = driverList.find(
                (d: Driver) => String(d.id) === values.driver
            );

            if (selectedDriver) {
                // Let the server handle the assignment and status update
                assignMovement.mutate({
                    movementId,
                    driverId: values.driver,
                    notes: values.notes,
                });

                // Update local state optimistically
                const driverName = [selectedDriver.firstName, selectedDriver.lastName]
                    .filter(Boolean)
                    .join(" ");

                onSave({
                    driver: values.driver,
                    driverName,
                    notes: values.notes,
                });
            }
        }

        driverForm.reset();
        setOpen(false);
    };

    const handleVehicleSubmit = (values: any) => {
        const isCleared = !values.vehicle?.trim();

        if (isCleared) {
            onSave(null);
            toast.success("Vehicle Removed");
        } else {
            const vehicleList = Array.isArray(vehicleData?.data) ? vehicleData.data : [];
            const selectedVehicle = vehicleList.find(
                (v: Vehicle) => String(v.id) === values.vehicle
            );

            if (selectedVehicle) {
                // Let the server handle the assignment and status update
                assignMovement.mutate({
                    movementId,
                    vehicleId: values.vehicle,
                });

                // Update local state optimistically
                const vehicleName = selectedVehicle.nickname || selectedVehicle.registrationNumber;
                const vehicleClass = getVehicleClassName(selectedVehicle.class);
                onSave({
                    vehicle: values.vehicle,
                    vehicleName,
                    vehicleClass,
                });
            }
        }
        vehicleForm.reset();
        setOpen(false);
    };

    // PREVENT OPENING WHEN DISABLED
    const handleOpenChange = (newOpen: boolean) => {
        if (disabled && newOpen) {
            return; // Don't open if disabled
        }
        setOpen(newOpen);
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild disabled={disabled}>
                <div className={disabled ? "pointer-events-none opacity-50 !cursor-not-allowed" : ""}>
                    {trigger}
                </div>
            </DialogTrigger>
            <DialogContent className="rounded-lg sm:max-w-[500px]">
                <DialogHeader className="pb-2">
                    <DialogTitle className="-mt-4 text-lg">
                        {isEditing ? "Edit" : "Assign"} {type === "driver" ? "Driver" : "Vehicle"}
                    </DialogTitle>
                </DialogHeader>

                {type === "driver" ? (
                    <Form {...driverForm}>
                        <form
                            onSubmit={driverForm.handleSubmit(handleDriverSubmit)}
                            className="space-y-4"
                        >
                            <FormField
                                control={driverForm.control}
                                name="driver"
                                render={({ field }) => {
                                    // Convert field value (string ID) to driver object for ComboBox
                                    const selectedDriver = field.value ?
                                        driverData?.data?.find((d: Driver) => d.id.toString() === field.value) : null;

                                    return (
                                        <FormItem>
                                            <Label>
                                                Select Driver {!isEditing && <span className="text-red-500">*</span>}
                                            </Label>
                                            <div className="space-y-2">
                                                <div className={disabled ? "pointer-events-none opacity-50" : ""}>
                                                    <DriverComboBox
                                                        value={selectedDriver}
                                                        onChange={(driver) => {
                                                            if (!disabled) {
                                                                field.onChange(driver ? driver.id.toString() : "");
                                                            }
                                                        }}
                                                        movementId={movementId}
                                                        placeholder="Search drivers..."
                                                    />
                                                </div>
                                                {isEditing && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => setShowUnassignConfirm(true)}
                                                        disabled={disabled}
                                                        className="text-red-600 hover:text-red-700"
                                                    >
                                                        Unassign Driver
                                                    </Button>
                                                )}
                                            </div>
                                            <FormMessage />
                                        </FormItem>
                                    );
                                }}
                            />

                            <FormField
                                control={driverForm.control}
                                name="notes"
                                render={({ field }) => (
                                    <FormItem>
                                        <Label>Notes</Label>
                                        <Textarea {...field} placeholder="Optional notes" disabled={disabled} maxLength={500} />
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            <DialogFooter className="gap-2 pt-4">
                                <DialogClose asChild>
                                    <Button className="cursor-pointer" type="button" variant="outline">
                                        Cancel
                                    </Button>
                                </DialogClose>
                                <Button className="cursor-pointer" type="submit" disabled={disabled}>
                                    {isEditing ? "Update" : "Assign"}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                ) : (
                    <Form {...vehicleForm}>
                        <form
                            onSubmit={vehicleForm.handleSubmit(handleVehicleSubmit)}
                            className="space-y-4"
                        >
                            <FormField
                                control={vehicleForm.control}
                                name="vehicle"
                                render={({ field }) => {
                                    // Convert field value (string ID) to vehicle object for ComboBox
                                    const selectedVehicle = field.value ?
                                        vehicleData?.data?.find((v: Vehicle) => v.id.toString() === field.value) : null;

                                    return (
                                        <FormItem>
                                            <Label>
                                                Select Vehicle {!isEditing && <span className="text-red-500">*</span>}
                                            </Label>
                                            <div className="space-y-2">
                                                <div className={disabled ? "pointer-events-none opacity-50" : ""}>
                                                    <VehicleComboBox
                                                        value={selectedVehicle}
                                                        onChange={(vehicle) => {
                                                            if (!disabled) {
                                                                field.onChange(vehicle ? vehicle.id.toString() : "");
                                                            }
                                                        }}
                                                        movementId={movementId}
                                                        placeholder="Search vehicles..."
                                                    />
                                                </div>
                                                {isEditing && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => field.onChange("")}
                                                        disabled={disabled}
                                                        className="text-red-600 hover:text-red-700"
                                                    >
                                                        Unassign Vehicle
                                                    </Button>
                                                )}
                                            </div>
                                            <FormMessage />
                                        </FormItem>
                                    );
                                }}
                            />

                            <DialogFooter className="gap-2 pt-4">
                                <DialogClose asChild>
                                    <Button className="cursor-pointer" type="button" variant="outline">
                                        Cancel
                                    </Button>
                                </DialogClose>
                                <Button className="cursor-pointer" type="submit" disabled={disabled}>
                                    {isEditing ? "Update" : "Assign"}
                                </Button>
                            </DialogFooter>
                        </form>
                    </Form>
                )}
            </DialogContent>

            {/* Only for driver */}
            {type === "driver" && (
                <UnassignDriverConfirmModal
                    open={showUnassignConfirm}
                    onCancel={() => setShowUnassignConfirm(false)}
                    onConfirm={() => {
                        driverForm.setValue("driver", "");
                        driverForm.handleSubmit(handleDriverSubmit)();
                        setShowUnassignConfirm(false);
                    }}
                />
            )}
        </Dialog>
    );
}