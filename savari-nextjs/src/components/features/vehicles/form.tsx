"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormMessage
} from "~/components/ui/form"
import { Input } from "~/components/ui/input"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select"
import { useVehicleClasses } from "~/hooks/queries/use-vehicle-classes"
import { useVehicleTypes } from "~/hooks/queries/use-vehicle-types"
import { VehicleCombobox } from "../shared/VehicleCombobox"
import { AddVehicleModal } from "./VehicleModal"

const vehicleFormSchema = z.object({
    nickname: z.string().min(1, "Vehicle nickname is required"),
    registrationNumber: z.string().min(1, "Registration number is required"),
    class: z.string().min(1, "Vehicle class is required"),
    type: z.string().min(1, "Vehicle type is required"),
    status: z.enum(["Active", "Inactive"]).default("Active"),
    maxSeats: z.union([z.number().int().positive(), z.null(), z.undefined()]).optional(),
    make: z.string().optional().or(z.null()),
    model: z.string().optional().or(z.null()),
    fuelType: z.union([z.enum(["Petrol", "Diesel", "Electric"]), z.null(), z.undefined()]).optional(),
    vin: z.string().optional().or(z.null()),
})

export type VehicleFormValues = z.infer<typeof vehicleFormSchema>

interface VehicleFormProps {
    defaultValues?: Partial<VehicleFormValues>
    onSubmit: (values: VehicleFormValues) => void | Promise<void>
    readOnly?: boolean
    formId?: string
}

export function VehicleForm({
    defaultValues = {
        nickname: "",
        registrationNumber: "",
        class: "",
        type: "",
        status: "Active",
        maxSeats: undefined,
        make: "",
        model: "",
        fuelType: undefined,
        vin: "",
    },
    onSubmit,
    readOnly = false,
    formId,
}: VehicleFormProps) {
    const form = useForm<VehicleFormValues>({
        resolver: zodResolver(vehicleFormSchema) as any,
        defaultValues,
        mode: "onBlur"
    })

    const statusOptions = ["Active", "Inactive"]
    const fuelTypes = ["Petrol", "Diesel", "Electric"]
    const [showAddClassModal, setShowAddClassModal] = useState(false);
    const [showAddTypeModal, setShowAddTypeModal] = useState(false);

    // used for the compobox to show & search vehicle class & type from
    const { data: vehicleClasses = [] } = useVehicleClasses();
    const { data: vehicleTypes = [] } = useVehicleTypes();

    // searching vehicle class
    const searchVehicleClasses = async (term: string) => {
        return vehicleClasses.filter((item) =>
            item.name.toLowerCase().includes(term.toLowerCase())
        );
    };
    // searching vehicle type
    const searchVehicleTypes = async (term: string) => {
        return vehicleTypes.filter((item) =>
            item.name.toLowerCase().includes(term.toLowerCase())
        );
    };

    const handleSubmit = async (values: VehicleFormValues) => {
        try {
            await onSubmit(values)
        } catch (error) {
            // Optional error handling
        }
    }

    return (
        <div className="space-y-6 max-w-4xl max-h-[60vh] overflow-y-auto">
            <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} id={formId} className="space-y-6">
                    <FormField
                        control={form.control}
                        name="nickname"
                        render={({ field }) => (
                            <FormItem>
                                <p className="text-sm font-medium">Enter Vehicle Nickname *</p>
                                <FormControl>
                                    <Input
                                        placeholder="Enter Vehicle Nickname"
                                        {...field}
                                        readOnly={readOnly}
                                        disabled={readOnly}
                                        className={readOnly ? "!opacity-100" : ""}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="registrationNumber"
                        render={({ field }) => (
                            <FormItem>
                                <p className="text-sm font-medium">Enter Registration Number *</p>
                                <FormControl>
                                    <Input
                                        placeholder="Enter Registration Number"
                                        {...field}
                                        readOnly={readOnly}
                                        disabled={readOnly}
                                        className={readOnly ? "!opacity-100" : ""}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full">
                        <div className="flex flex-col">
                            <FormField
                                control={form.control}
                                name="class"
                                render={({ field }) => (
                                    <FormItem className="w-full">
                                        <p className="text-sm font-medium">Select Vehicle Class *</p>
                                        <VehicleCombobox
                                            value={field.value}
                                            onChange={field.onChange}
                                            type="class"
                                            placeholder="Select class"
                                            onAddNew={() => setShowAddClassModal(true)}
                                            fetchItems={async () => vehicleClasses}
                                            searchItems={searchVehicleClasses}
                                        />
                                        <FormMessage className="text-red-500 text-sm mt-1" />
                                    </FormItem>
                                )}
                            />
                        </div>

                        <div className="flex flex-col">
                            <FormField
                                control={form.control}
                                name="type"
                                render={({ field }) => (
                                    <FormItem className="w-full">
                                        <p className="text-sm font-medium">Select Vehicle Type *</p>
                                        <VehicleCombobox
                                            value={field.value}
                                            onChange={field.onChange}
                                            type="type"
                                            placeholder="Select type"
                                            onAddNew={() => setShowAddTypeModal(true)}
                                            fetchItems={async () => vehicleTypes}
                                            searchItems={searchVehicleTypes}
                                        />
                                        <FormMessage className="text-red-500 text-sm mt-1" />
                                    </FormItem>
                                )}
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full">
                        <FormField
                            control={form.control}
                            name="make"
                            render={({ field }) => (
                                <FormItem>
                                    <p className="text-sm font-medium">Enter Make </p>
                                    <FormControl>
                                        <Input
                                            placeholder="Enter Make"
                                            {...field}
                                            value={field.value ?? ""}
                                            readOnly={readOnly}
                                            disabled={readOnly}
                                            className={readOnly ? "!opacity-100" : ""}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="model"
                            render={({ field }) => (
                                <FormItem>
                                    <p className="text-sm font-medium">Enter Model</p>
                                    <FormControl>
                                        <Input
                                            placeholder="Enter Model"
                                            {...field}
                                            value={field.value ?? ""}
                                            readOnly={readOnly}
                                            disabled={readOnly}
                                            className={readOnly ? "!opacity-100" : ""}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full">
                        <FormField
                            control={form.control}
                            name="maxSeats"
                            render={({ field }) => (
                                <FormItem>
                                    <p className="text-sm font-medium">Enter Max Seats</p>
                                    <FormControl>
                                        <Input
                                            type="number"
                                            placeholder="Enter Max Seats"
                                            {...field}
                                            onChange={(e) => {
                                                const value = e.target.value ? parseInt(e.target.value) : null;
                                                field.onChange(value);
                                            }}
                                            value={field.value === undefined || field.value === null ? "" : field.value}
                                            readOnly={readOnly}
                                            disabled={readOnly}
                                            className={readOnly ? "!opacity-100" : ""}
                                            min={1}
                                        />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />

                        <FormField
                            control={form.control}
                            name="fuelType"
                            render={({ field }) => (
                                <FormItem>
                                    <p className="text-sm font-medium">Select Fuel Type</p>
                                    {readOnly ? (
                                        <Input
                                            value={field.value || ""}
                                            readOnly
                                            disabled
                                            className={readOnly ? "!opacity-100" : ""}
                                        />
                                    ) : (
                                        <Select
                                            onValueChange={field.onChange}
                                            value={field.value || ""}
                                            disabled={readOnly}
                                        >
                                            <FormControl>
                                                <SelectTrigger className="w-full">
                                                    <SelectValue placeholder="Select Fuel Type" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {fuelTypes.map((type) => (
                                                    <SelectItem key={type} value={type}>
                                                        {type}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>

                    <FormField
                        control={form.control}
                        name="vin"
                        render={({ field }) => (
                            <FormItem>
                                <p className="text-sm font-medium">Enter VIN</p>
                                <FormControl>
                                    <Input
                                        placeholder="Enter VIN"
                                        {...field}
                                        value={field.value ?? ""}
                                        readOnly={readOnly}
                                        disabled={readOnly}
                                        className={readOnly ? "!opacity-100" : ""}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="flex flex-col">
                        <FormField
                            control={form.control}
                            name="status"
                            render={({ field }) => (
                                <FormItem className="w-full">
                                    <p className="text-sm font-medium">Select Status</p>
                                    {readOnly ? (
                                        <Input
                                            value={field.value}
                                            readOnly
                                            disabled
                                            className={readOnly ? "!opacity-100 !w-full" : " !w-full"}
                                        />
                                    ) : (
                                        <Select
                                            onValueChange={field.onChange}
                                            defaultValue={field.value}
                                            disabled={readOnly}
                                        >
                                            <FormControl>
                                                <SelectTrigger className="w-full">
                                                    <SelectValue placeholder="Select Type" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {statusOptions.map((status) => (
                                                    <SelectItem key={status} value={status}>
                                                        {status}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    )}
                                    <FormMessage className="text-red-500 text-sm mt-1" />
                                </FormItem>
                            )}
                        />
                    </div>

                </form>
                <AddVehicleModal
                    type="class"
                    open={showAddClassModal}
                    onClose={() => setShowAddClassModal(false)}
                    onSuccess={(newId) => {
                        form.setValue("class", newId)
                        setShowAddClassModal(false)
                    }}
                />

                <AddVehicleModal
                    type="type"
                    open={showAddTypeModal}
                    onClose={() => setShowAddTypeModal(false)}
                    onSuccess={(newId) => {
                        form.setValue("type", newId)
                        setShowAddTypeModal(false)
                    }}
                />
            </Form>
        </div>
    )

}
