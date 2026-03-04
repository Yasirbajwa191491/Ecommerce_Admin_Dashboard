"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Checkbox } from "~/components/ui/checkbox";
import { DatePicker } from "~/components/ui/date-time-picker";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import type { InvoiceFormData, InvoiceFormProps } from "~/types/entities/invoices";

// Update the form schema to handle Date objects
const invoiceFormSchema = z.object({
    customerName: z.string().min(1, "Customer name is required"),
    businessName: z.string().optional(),
    invoiceDate: z.date({
        required_error: "Invoice date is required",
    }),
    dueDate: z.date({
        required_error: "Due date is required",
    }),
    depositRequired: z.boolean(),
    depositDueDate: z.date().optional(),
    poNumber: z.string().optional(),
});

export function InvoiceForm2({
    defaultValues,
    onSubmit,
    onChange,
    readOnly = false,
    loading = false,
    resetKey = 0, // Add this line
}: InvoiceFormProps & { onChange?: (data: Partial<InvoiceFormData>) => void, resetKey?: number }) {
    const form = useForm<InvoiceFormData>({
        resolver: zodResolver(invoiceFormSchema),
        defaultValues: {
            customerName: defaultValues?.customerName || "",
            businessName: defaultValues?.businessName || "",
            invoiceDate: defaultValues?.invoiceDate ? new Date(defaultValues.invoiceDate) : new Date(),
            dueDate: defaultValues?.dueDate ? new Date(defaultValues.dueDate) : new Date(),
            depositRequired: defaultValues?.depositRequired ?? false,
            depositDueDate: defaultValues?.depositDueDate ? new Date(defaultValues.depositDueDate) : undefined,
            poNumber: defaultValues?.poNumber || "",
        },
    });

    // Add an effect to reset the form when resetKey changes
    useEffect(() => {
        if (resetKey > 0) {
            form.reset({
                customerName: defaultValues?.customerName || "",
                businessName: defaultValues?.businessName || "",
                invoiceDate: defaultValues?.invoiceDate ? new Date(defaultValues.invoiceDate) : new Date(),
                dueDate: defaultValues?.dueDate ? new Date(defaultValues.dueDate) : new Date(),
                depositRequired: defaultValues?.depositRequired ?? false,
                depositDueDate: defaultValues?.depositDueDate ? new Date(defaultValues.depositDueDate) : undefined,
                poNumber: defaultValues?.poNumber || "",
            });
        }
    }, [resetKey, form, defaultValues]);

    // Watch for form changes and call onChange if provided
    useEffect(() => {
        const subscription = form.watch((value, { name }) => {
            if (onChange && name) {
                // Only send the changed field
                const changedValue = { [name]: value[name as keyof InvoiceFormData] };
                onChange(changedValue as Partial<InvoiceFormData>);
            }
        });

        return () => subscription.unsubscribe();
    }, [form, onChange]);

    const handleSubmit = (data: InvoiceFormData) => {
        if (onSubmit) onSubmit(data);
    };

    // Check if business name exists to conditionally render the field
    const showBusinessName = defaultValues?.businessName && defaultValues.businessName.trim() !== "";

    return (
        <div className="space-y-6 max-w-4xl">
            <form id="invoice-form" onSubmit={form.handleSubmit(handleSubmit as any)} className="space-y-6">
                <div className="grid grid-cols-1 gap-4">
                    <div className="grid grid-cols-[150px_1fr] items-center">
                        <Label htmlFor="customerName" className="font-medium">Customer Name</Label>
                        <div>
                            <Input
                                id="customerName"
                                {...form.register("customerName")}
                                className={`${form.formState.errors.customerName ? "border-red-500" : ""} bg-slate-50 [&:disabled]:opacity-100`}
                                readOnly={true}
                                disabled={true}
                            />
                            {form.formState.errors.customerName && (
                                <p className="text-sm text-red-500 mt-1">
                                    {form.formState.errors.customerName.message}
                                </p>
                            )}
                        </div>
                    </div>

                    {showBusinessName && (
                        <div className="grid grid-cols-[150px_1fr] items-center">
                            <Label htmlFor="businessName" className="font-medium">Business Name</Label>
                            <Input
                                id="businessName"
                                {...form.register("businessName")}
                                readOnly={true}
                                disabled={true}
                                className="bg-slate-50 [&:disabled]:opacity-100"
                                placeholder="Write Business Name"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-[150px_1fr] items-center">
                        <Label htmlFor="invoiceDate" className="font-medium">Invoice Date</Label>
                        <div>
                            <DatePicker
                                value={form.watch("invoiceDate")}
                                onChange={(date) => {
                                    form.setValue("invoiceDate", date === null ? new Date() : date);
                                    if (onChange) {
                                        onChange({ invoiceDate: date === null ? new Date() : date });
                                    }
                                }}
                                disabled={false}
                                aria-invalid={!!form.formState.errors.invoiceDate}
                            />
                            {form.formState.errors.invoiceDate && (
                                <p className="text-sm text-red-500 mt-1">
                                    {form.formState.errors.invoiceDate.message}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-[150px_1fr] items-center">
                        <Label htmlFor="dueDate" className="font-medium">Due Date</Label>
                        <div>
                            <DatePicker
                                value={form.watch("dueDate")}
                                onChange={(date) => {
                                    // Always provide a valid Date object, never undefined
                                    form.setValue("dueDate", date === null ? new Date() : date);
                                    // Trigger onChange with the updated date
                                    if (onChange) {
                                        onChange({ dueDate: date === null ? new Date() : date });
                                    }
                                }}
                                disabled={readOnly || loading}
                                aria-invalid={!!form.formState.errors.dueDate}
                            />
                            {form.formState.errors.dueDate && (
                                <p className="text-sm text-red-500 mt-1">
                                    {form.formState.errors.dueDate.message}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-[150px_1fr] items-center">
                        <Label htmlFor="depositRequired" className="font-medium">Deposit Required</Label>
                        <div className="flex items-center gap-6 justify-between">
                            <div className="flex items-center gap-2">
                                <Checkbox
                                    id="depositRequired"
                                    checked={form.watch("depositRequired")}
                                    className="cursor-pointer"
                                    onCheckedChange={(checked) =>
                                        form.setValue("depositRequired", checked === true, { shouldDirty: true })
                                    }
                                    disabled={readOnly || loading}
                                />
                                <span className="text-sm leading-none">Yes</span>
                            </div>

                            {form.watch("depositRequired") && (
                                <div className="flex items-center gap-3">
                                    <Label htmlFor="depositDueDate" className="whitespace-nowrap m-0">Deposit Due Date</Label>
                                    <DatePicker
                                        value={form.watch("depositDueDate") || null}
                                        onChange={(date) => {
                                            // Since depositDueDate is optional in the schema, we can keep it as is
                                            form.setValue("depositDueDate", date === null ? undefined : date);
                                            // Trigger onChange with the updated date
                                            if (onChange) {
                                                onChange({ depositDueDate: date === null ? undefined : date });
                                            }
                                        }}
                                        disabled={readOnly || loading}
                                        aria-invalid={!!form.formState.errors.depositDueDate}
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-[150px_1fr] items-center">
                        <Label htmlFor="poNumber" className="font-medium">PO Number</Label>
                        <Input
                            id="poNumber"
                            {...form.register("poNumber")}
                            readOnly={readOnly}
                            disabled={loading}
                            className=""
                        />
                    </div>
                </div>
            </form>
        </div>
    );
}

export default InvoiceForm2;