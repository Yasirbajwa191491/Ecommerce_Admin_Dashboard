"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { useAddVehicleClass } from "~/hooks/queries/use-vehicle-classes";
import { useAddVehicleType } from "~/hooks/queries/use-vehicle-types";

interface AddVehicleModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: (id: string) => void;
    type: "class" | "type";
}

const vehicleSchema = z.object({
    name: z.string().min(2, "Name must be at least 2 characters"),
});

type VehicleFormData = z.infer<typeof vehicleSchema>;

export function AddVehicleModal({ open, onClose, onSuccess, type }: AddVehicleModalProps) {
    const [loading, setLoading] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<VehicleFormData>({
        resolver: zodResolver(vehicleSchema),
    });

    const addClass = useAddVehicleClass();
    const addType = useAddVehicleType();

    const onSubmit = async (data: VehicleFormData) => {
        setLoading(true);
        try {
            const name = data.name.trim();
            if (!name) {
                toast.error("Name is required");
                return;
            }

            const mutation = type === "class" ? addClass : addType;
            const res = await mutation.mutateAsync({ name });
            toast.success(`Vehicle ${type === "class" ? "class" : "type"} added successfully`);

            onSuccess(res.id);
            reset();
        } catch (err) {
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add Vehicle {type === "class" ? "Class" : "Type"}</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                    <div>
                        <Input
                            placeholder={`Enter ${type} name`}
                            {...register("name")}
                        />
                        {errors.name && (
                            <p className="text-sm text-red-500 mt-1">{errors.name.message}</p>
                        )}
                    </div>

                    <div className="flex justify-end gap-2">
                        <Button className="cursor-pointer" variant="outline" type="button" onClick={onClose}>
                            Cancel
                        </Button>
                        <Button className="cursor-pointer" type="submit" disabled={loading}>
                            {loading ? "Saving..." : `Add ${type === "class" ? "Class" : "Type"}`}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
