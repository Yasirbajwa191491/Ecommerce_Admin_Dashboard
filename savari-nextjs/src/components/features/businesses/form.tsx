"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { CountryCombobox } from "~/components/ui/country-combobox";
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
import { Switch } from "~/components/ui/switch";
import { COUNTRIES } from "~/constants/Data";
import { type CreateBusinessData } from "~/lib/validations/business-profile";

const businessFormSchema = z.object({
    name: z.string().trim().min(1, "Business name is required").max(100),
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
    email: z.string().trim().max(100).optional().or(z.literal("")).refine(
        (val) => !val || val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
        {
            message: "Invalid email format",
        }
    ),
    addressLine1: z.string().trim().max(100).optional().or(z.literal("")),
    addressLine2: z.string().trim().max(100).optional().or(z.literal("")),
    city: z.string().trim().max(50).optional().or(z.literal("")),
    postcode: z.string().trim().max(20).optional().or(z.literal("")),
    country: z.string().trim().max(50).optional().or(z.literal("")),
    paymentTerms: z.boolean(),
    groupedInvoice: z.boolean(),
    status: z.boolean(),
});

type BusinessFormValues = z.infer<typeof businessFormSchema>;

interface BusinessFormProps {
    defaultValues?: Partial<BusinessFormValues>;
    onSubmit: (values: CreateBusinessData) => void;
    isLoading: boolean;
}

export function BusinessForm({ defaultValues, onSubmit, isLoading }: BusinessFormProps) {
    const form = useForm<BusinessFormValues>({
        resolver: zodResolver(businessFormSchema),
        defaultValues: {
            name: "",
            phone: "",
            email: "",
            addressLine1: "",
            addressLine2: "",
            city: "",
            postcode: "",
            country: "",
            paymentTerms: false,
            groupedInvoice: false,
            status: true,
            ...defaultValues,
        },
    });

    const countryOptions = COUNTRIES.map((country) => ({
        value: country.name,
        label: country.name,
    }));

    const handleSubmit = (values: BusinessFormValues) => {
        const transformedData: CreateBusinessData = { ...values };
        onSubmit(transformedData);
    };

    return (
        <div className="space-y-6 max-w-4xl max-h-[60vh] overflow-y-auto">
            <form id="business-form" onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Business Information </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="name">Business Name *</Label>
                                <Input
                                    id="name"
                                    {...form.register("name")}
                                    className={form.formState.errors.name ? "border-red-500" : ""}
                                    placeholder="Enter Business Name"
                                />
                                {form.formState.errors.name && (
                                    <p className="text-sm text-red-500">{form.formState.errors.name.message}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="phone">Phone Number</Label>
                                <Input id="phone" {...form.register("phone")} placeholder="+1 (555) 123-4567" />
                                {form.formState.errors.phone && (
                                    <p className="text-sm text-red-500">{form.formState.errors.phone.message}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    {...form.register("email")}
                                    placeholder="business@example.com"
                                    className={form.formState.errors.email ? "border-red-500" : ""}
                                />
                                {form.formState.errors.email && (
                                    <p className="text-sm text-red-500">{form.formState.errors.email.message}</p>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Address Information</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="addressLine1">Address Line 1</Label>
                                <Input id="addressLine1" {...form.register("addressLine1")} placeholder="123 Main St" />
                            </div>
                            <div className="md:col-span-2 space-y-2">
                                <Label htmlFor="addressLine2">Address Line 2</Label>
                                <Input id="addressLine2" {...form.register("addressLine2")} />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="city">City</Label>
                                <Input id="city" {...form.register("city")} placeholder="New York" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="postcode">Postcode</Label>
                                <Input id="postcode" {...form.register("postcode")} placeholder="10001" />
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

                <Card>
                    <CardHeader>
                        <CardTitle className="text-lg">Payment Terms</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label className="block font-medium">Business has Credit Account?</Label>
                                <div className="flex items-center gap-2">
                                    <Switch
                                        id="paymentTerms"
                                        checked={form.watch("paymentTerms")}
                                        onCheckedChange={(checked) => form.setValue("paymentTerms", checked)}
                                    />
                                    <span className="text-sm text-muted-foreground">
                                        {form.watch("paymentTerms") ? "Yes" : "No"}
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Enable this if the business can pay invoices on credit terms (e.g., Net 30 days)
                                </p>
                            </div>

                            {form.watch("paymentTerms") && (
                                <div className="space-y-2">
                                    <Label className="block font-medium">Group Multiple Jobs into Single Invoice?</Label>
                                    <div className="flex items-center gap-2">
                                        <Switch
                                            id="groupedInvoice"
                                            checked={form.watch("groupedInvoice")}
                                            onCheckedChange={(checked) => form.setValue("groupedInvoice", checked)}
                                        />
                                        <span className="text-sm text-muted-foreground">
                                            {form.watch("groupedInvoice") ? "Yes" : "No"}
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        When enabled, multiple jobs for this business will be combined into a single invoice
                                    </p>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Separator />

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-2">
                        <Label className="block font-medium">Status</Label>
                        <Select
                            value={form.watch("status") ? "active" : "inactive"}
                            onValueChange={(value) => form.setValue("status", value === "active")}
                        >
                            <SelectTrigger className="w-full sm:w-[200px]">
                                <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </form>
        </div>
    );
}

export type { BusinessFormValues };

