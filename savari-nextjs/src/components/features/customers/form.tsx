"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import * as z from "zod";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { CountryCombobox } from "~/components/ui/country-combobox";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "~/components/ui/select";
import { Separator } from "~/components/ui/separator";
import { COUNTRIES } from "~/constants/Data";
import { type CreateCustomerData } from "~/lib/validations/customer";
import { createBusiness } from "~/server/business";
import type { Business } from "~/types/business";
import { BusinessForm, type BusinessFormValues } from "../businesses/form";
import { BusinessCombobox } from "../shared/BusinessCombobox";

// Schema
const customerFormSchema = z.object({
    firstName: z.string().min(1, "First Name is required"),
    lastName: z.string().optional().or(z.literal("")),
    email: z.string().min(1, "Email is required").email("Invalid email address"),
    phone: z
        .string()
        .max(20, "Phone number must be at most 20 characters")
        .optional()
        .or(z.literal(""))
        .refine(
            (val) =>
                typeof val === "undefined" ||
                val === "" ||
                /^[\d+().\-\s]+$/.test(val),
            {
                message: "Invalid phone number format",
            }
        ),
    businessId: z.string().nullable().optional().transform((val) => val === "" ? null : val),
    addressLine1: z.string().optional().or(z.literal("")),
    addressLine2: z.string().optional().or(z.literal("")),
    city: z.string().optional().or(z.literal("")),
    postcode: z.string().optional().or(z.literal("")),
    country: z.string().optional().or(z.literal("")),
    status: z.boolean(),
    notes: z.string().optional().or(z.literal("")),
});

type CustomerFormValues = z.infer<typeof customerFormSchema>;

interface CustomerFormProps {
    defaultValues?: Partial<CustomerFormValues>;
    onSubmit: (values: CreateCustomerData) => void;
    readOnly?: boolean;
    businesses: Business[];
    loading?: boolean;
    loadingBusinesses?: boolean;
    formId?: string;
}

export function CustomerForm({
    defaultValues,
    onSubmit,
    readOnly = false,
    businesses,
    loading,
    formId = 'customer-form'
}: CustomerFormProps) {
    const form = useForm<CustomerFormValues>({
        resolver: zodResolver(customerFormSchema),
        defaultValues: {
            firstName: defaultValues?.firstName || "",
            lastName: defaultValues?.lastName || "",
            phone: defaultValues?.phone || "",
            email: defaultValues?.email || "",
            businessId: defaultValues?.businessId || "",
            status: defaultValues?.status ?? true,
            addressLine1: defaultValues?.addressLine1 || "",
            addressLine2: defaultValues?.addressLine2 || "",
            city: defaultValues?.city || "",
            postcode: defaultValues?.postcode || "",
            country: defaultValues?.country || "",
            notes: defaultValues?.notes || "",
        },
    });

    const [isCreatingBusiness, setIsCreatingBusiness] = useState(false);
    const [businessFormOpen, setBusinessFormOpen] = useState(false);
    const queryClient = useQueryClient();

    const handleCreateBusiness = async (values: BusinessFormValues) => {
        try {
            setIsCreatingBusiness(true);

            const response = await createBusiness({
                ...values,
                status: values.status,
                paymentTerms: values.paymentTerms,
            });

            if (!response?.success || !response.business) {
                throw new Error(response?.error || "Failed to create business");
            }

            form.setValue("businessId", response.business.id, { shouldValidate: true });
            queryClient.invalidateQueries({ queryKey: ["businesses"] });
            setBusinessFormOpen(false);
            toast.success("Business created successfully!");
        } catch (error: any) {
            toast.error(error.message || "Failed to create business");
        } finally {
            setIsCreatingBusiness(false);
        }
    };

    const countryOptions = COUNTRIES.map((c) => ({
        value: c.name,
        label: c.name,
    }));

    return (
        <div className="space-y-6 max-w-4xl max-h-[60vh] overflow-y-auto">
            <form id={formId} onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {/* Personal Info */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Personal Information</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="firstName">First Name *</Label>
                                <Input
                                    id="firstName"
                                    {...form.register("firstName")}
                                    className={form.formState.errors.firstName ? "border-red-500" : ""}
                                    readOnly={readOnly}
                                />
                                {form.formState.errors.firstName && (
                                    <p className="text-sm text-red-500">
                                        {form.formState.errors.firstName.message}
                                    </p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="lastName">Last Name</Label>
                                <Input id="lastName" {...form.register("lastName")} readOnly={readOnly} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email">Email *</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    {...form.register("email")}
                                    className={form.formState.errors.email ? "border-red-500" : ""}
                                    readOnly={readOnly}
                                />
                                {form.formState.errors.email && (
                                    <p className="text-sm text-red-500">{form.formState.errors.email.message}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="phone">Phone Number</Label>
                                <Input
                                    id="phone"
                                    {...form.register("phone")}
                                    className={form.formState.errors.phone ? "border-red-500" : ""}
                                    readOnly={readOnly}
                                />
                                {form.formState.errors.phone && (
                                    <p className="text-sm text-red-500">{form.formState.errors.phone.message}</p>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Address Info */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Address Information</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="addressLine1">Address Line 1</Label>
                                <Input id="addressLine1" {...form.register("addressLine1")} readOnly={readOnly} />
                            </div>

                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="addressLine2">Address Line 2</Label>
                                <Input id="addressLine2" {...form.register("addressLine2")} readOnly={readOnly} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="city">City</Label>
                                <Input id="city" {...form.register("city")} readOnly={readOnly} />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="postcode">Postcode</Label>
                                <Input id="postcode" {...form.register("postcode")} readOnly={readOnly} />
                            </div>

                            <Controller
                                control={form.control}
                                name="country"
                                render={({ field }) => (
                                    <div className="md:col-span-2 space-y-2">
                                        <Label htmlFor="country">Country</Label>
                                        <CountryCombobox
                                            value={field.value || ""}
                                            onChange={field.onChange}
                                            options={countryOptions}
                                            className="w-full"

                                        />
                                    </div>
                                )}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Business */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Business</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            <Label htmlFor="business">Select Business</Label>
                            <BusinessCombobox
                                value={form.watch("businessId") || ""}
                                onChange={(value) => form.setValue("businessId", value, { shouldValidate: true })}
                                className={form.formState.errors.businessId ? "border-red-500" : ""}
                                initialBusinesses={businesses}
                                onAddNewBusiness={() => setBusinessFormOpen(true)}
                                status={true}
                            />
                            {form.formState.errors.businessId && (
                                <p className="mt-1 text-sm text-red-500">
                                    {form.formState.errors.businessId.message}
                                </p>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Status (can still be submitted externally) */}
                {!readOnly && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="space-y-2">
                            <Label className="block font-medium">Status</Label>
                            <Select
                                value={form.watch("status") ? "active" : "inactive"}
                                onValueChange={(value) => form.setValue("status", value === "active")}
                                disabled={readOnly}
                            >
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder="Select status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="inactive">Inactive</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                )}

                <Separator />
            </form>

            {/* Business Creation Dialog */}
            <Dialog open={businessFormOpen} onOpenChange={setBusinessFormOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Business</DialogTitle>
                    </DialogHeader>
                    <BusinessForm
                        onSubmit={handleCreateBusiness}
                        isLoading={isCreatingBusiness}
                    />
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline" >
                                Cancel
                            </Button>
                        </DialogClose>
                        <Button
                            type="submit"
                            form="business-form"
                            disabled={isCreatingBusiness}
                            className="min-w-[120px]"
                        >
                            {isCreatingBusiness && (
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            )}
                            {isCreatingBusiness ? "Saving..." : "Create Business"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* <Dialog open={businessFormOpen} onOpenChange={setBusinessFormOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Add New Business</DialogTitle>
                    </DialogHeader>
                    <BusinessForm onSubmit={handleCreateBusiness} isLoading={isCreatingBusiness} />
                </DialogContent>
            </Dialog> */}
        </div>
    );
}
