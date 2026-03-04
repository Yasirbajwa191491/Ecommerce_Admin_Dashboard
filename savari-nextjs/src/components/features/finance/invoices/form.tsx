"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, ChevronDown, ChevronRight, DollarSign, Edit, FileText, MapPin, User } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CustomerForm } from "~/components/features/customers/form";
import { Button } from "~/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import { DatePicker } from "~/components/ui/date-time-picker";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Separator } from "~/components/ui/separator";
import { useEditCustomer } from "~/hooks/queries/use-customers";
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

export function InvoiceForm({
    defaultValues,
    onSubmit,
    onChange,
    readOnly = false,
    loading = false,
    resetKey = 0,
    businessData,
    journeys,
    customerData: propCustomerData,
    onCustomerUpdate,
    businesses,
}: InvoiceFormProps & {
    onChange?: (data: Partial<InvoiceFormData>) => void,
    resetKey?: number,
    customerData?: {
        id?: string;
        firstName?: string;
        lastName?: string;
        email?: string;
        phone?: string;
        businessId?: string;
        addressLine1?: string;
        addressLine2?: string;
        city?: string;
        postcode?: string;
        country?: string;
        notes?: string;
        status?: boolean;
    };
    businesses;
    onCustomerUpdate?: () => void;
}) {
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

    const [isCustomerEditOpen, setIsCustomerEditOpen] = useState(false);
    const [isAddressCollapsed, setIsAddressCollapsed] = useState(true); // Closed by default

    // Customer update mutation
    const editCustomerMutation = useEditCustomer();

    // Use real customer data from props, with fallbacks for display
    const customerData = propCustomerData || {
        id: "",
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        businessId: "",
        addressLine1: "",
        addressLine2: "",
        city: "",
        postcode: "",
        country: "",
        notes: "",
        status: true,
    };

    // Helper function to validate due date against departure date and business credit
    const validateDueDate = (selectedDueDate: Date): boolean => {
        // If no business data or journeys, allow any date
        if (!businessData || !journeys || journeys.length === 0) {
            return true;
        }

        // If business has payment terms (credit), allow any due date
        if (businessData.paymentTerms) {
            return true;
        }

        // Find the earliest departure date from all journeys
        const departureDates = journeys
            .map(journey => journey.collectionAddress?.departureDate)
            .filter((date): date is string | Date => date !== null && date !== undefined) // Type guard to filter out null/undefined
            .map(date => new Date(date));

        if (departureDates.length === 0) {
            return true; // No departure dates to validate against
        }

        const earliestDepartureDate = new Date(Math.min(...departureDates.map(d => d.getTime())));

        // Due date must not be after departure date for businesses without credit
        return selectedDueDate <= earliestDepartureDate;
    };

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

    const handleCustomerEdit = async (updatedCustomerData: any) => {
        try {
            if (!customerData.id) {
                toast.error("Customer ID is missing. Cannot update customer.");
                return;
            }

            // Call the customer update mutation
            await editCustomerMutation.mutateAsync({
                id: customerData.id,
                data: updatedCustomerData
            });

            // Close the dialog
            setIsCustomerEditOpen(false);

            // Show success message
            toast.success("Customer information updated successfully!");

            // Note: The parent component should handle refreshing invoice data
            // to reflect the updated customer information
            if (onCustomerUpdate) {
                onCustomerUpdate();
            }
        } catch (error) {
            console.error('Failed to update customer:', error);
            toast.error("Failed to update customer information. Please try again.");
        }
    };

    // Check if business name exists to conditionally render the field
    // const showBusinessName = defaultValues?.businessName && defaultValues.businessName.trim() !== "";

    const customerBusiness = businesses?.find(business => business.id === customerData?.businessId);
    const showBusinessName = customerBusiness?.name;

    // Compute effective contact details - prioritize business over customer when customer is linked to business
    const effectiveContactDetails = useMemo(() => {
        // If customer is not linked to a business, use customer details
        if (!customerData?.businessId || !businessData) {
            return {
                email: customerData?.email || "",
                phone: customerData?.phone || "",
                addressLine1: customerData?.addressLine1 || "",
                addressLine2: customerData?.addressLine2 || "",
                city: customerData?.city || "",
                postcode: customerData?.postcode || "",
                country: customerData?.country || "",
            };
        }

        // Customer is linked to business - prioritize business details, fallback to customer
        return {
            email: businessData?.email || customerData?.email || "",
            phone: businessData?.phone || customerData?.phone || "",
            addressLine1: businessData?.addressLine1 || customerData?.addressLine1 || "",
            addressLine2: businessData?.addressLine2 || customerData?.addressLine2 || "",
            city: businessData?.city || customerData?.city || "",
            postcode: businessData?.postcode || customerData?.postcode || "",
            country: businessData?.country || customerData?.country || "",
        };
    }, [customerData, businessData]);

    return (
        <div className="w-full space-y-6">
            <form id="invoice-form" onSubmit={form.handleSubmit(handleSubmit as any)} className="space-y-6">
                {/* Customer Information Card */}
                <Card className="shadow-sm">
                    <CardHeader className="pb-4">
                        <div className="flex items-center justify-between">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <User className="h-5 w-5 text-blue-600" />
                                Customer Information
                            </CardTitle>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setIsCustomerEditOpen(true)}
                                className="flex items-center gap-2"
                            >
                                <Edit className="h-4 w-4" />
                                Edit Customer
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {/* Business Name at top if available */}
                        {showBusinessName && (
                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                <Label className="text-sm font-medium text-blue-800">Business</Label>
                                <p className="text-lg font-semibold text-blue-900 mt-1">
                                    {showBusinessName}
                                </p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            {/* Customer Name Fields */}
                            <div className="space-y-2">
                                <Label className="text-sm font-medium text-gray-700">
                                    First Name
                                </Label>
                                <div className="relative">
                                    <Input
                                        value={customerData.firstName}
                                        className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                        readOnly={true}
                                        disabled={true}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm font-medium text-gray-700">
                                    Last Name
                                </Label>
                                <Input
                                    value={customerData.lastName}
                                    readOnly={true}
                                    disabled={true}
                                    className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                />
                            </div>

                            {/* Contact Information */}
                            <div className="space-y-2">
                                <Label className="text-sm font-medium text-gray-700">
                                    Email Address
                                </Label>
                                <Input
                                    value={effectiveContactDetails.email}
                                    readOnly={true}
                                    disabled={true}
                                    className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm font-medium text-gray-700">
                                    Phone Number
                                </Label>
                                <Input
                                    value={effectiveContactDetails.phone}
                                    readOnly={true}
                                    disabled={true}
                                    className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                />
                            </div>
                        </div>

                        <Separator />

                        {/* Address Information */}
                        <div className="space-y-4">
                            <button
                                type="button"
                                onClick={() => setIsAddressCollapsed(!isAddressCollapsed)}
                                className="w-full flex items-center justify-between p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors duration-200 group"
                            >
                                <div className="flex items-center gap-2">
                                    <MapPin className="h-4 w-4 text-gray-600" />
                                    <h3 className="font-medium text-gray-900">Address</h3>
                                    <span className="text-sm text-gray-500">
                                        {isAddressCollapsed ? '(Click to expand)' : '(Click to minimize)'}
                                    </span>
                                </div>
                                {isAddressCollapsed ? (
                                    <ChevronRight className="h-4 w-4 text-gray-500 group-hover:text-gray-700 transition-colors" />
                                ) : (
                                    <ChevronDown className="h-4 w-4 text-gray-500 group-hover:text-gray-700 transition-colors" />
                                )}
                            </button>

                            {!isAddressCollapsed && (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in slide-in-from-top-2 duration-300">
                                    <div className="lg:col-span-2 space-y-2">
                                        <Label className="text-sm font-medium text-gray-700">
                                            Address Line 1
                                        </Label>
                                        <Input
                                            value={effectiveContactDetails.addressLine1}
                                            readOnly={true}
                                            disabled={true}
                                            className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                        />
                                    </div>

                                    <div className="lg:col-span-2 space-y-2">
                                        <Label className="text-sm font-medium text-gray-700">
                                            Address Line 2
                                        </Label>
                                        <Input
                                            value={effectiveContactDetails.addressLine2}
                                            readOnly={true}
                                            disabled={true}
                                            className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                            placeholder="Optional"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-gray-700">
                                            City
                                        </Label>
                                        <Input
                                            value={effectiveContactDetails.city}
                                            readOnly={true}
                                            disabled={true}
                                            className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-gray-700">
                                            Postcode
                                        </Label>
                                        <Input
                                            value={effectiveContactDetails.postcode}
                                            readOnly={true}
                                            disabled={true}
                                            className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                        />
                                    </div>

                                    <div className="lg:col-span-2 space-y-2">
                                        <Label className="text-sm font-medium text-gray-700">
                                            Country
                                        </Label>
                                        <Input
                                            value={effectiveContactDetails.country}
                                            readOnly={true}
                                            disabled={true}
                                            className="bg-slate-50 [&:disabled]:opacity-100 h-12 text-base"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Invoice Details and Payment Terms - Side by Side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Invoice Details Card */}
                    <Card className="shadow-sm">
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <FileText className="h-5 w-5 text-green-600" />
                                Invoice Details
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-1 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="invoiceDate" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                        <Calendar className="h-4 w-4" />
                                        Invoice Date
                                    </Label>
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

                                <div className="space-y-2">
                                    <Label htmlFor="dueDate" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                        <Calendar className="h-4 w-4" />
                                        Due Date
                                    </Label>
                                    <div>
                                        <DatePicker
                                            value={form.watch("dueDate")}
                                            onChange={(date) => {
                                                const selectedDate = date === null ? new Date() : date;

                                                // Validate the selected due date
                                                if (!validateDueDate(selectedDate)) {
                                                    // Show alert for validation failure
                                                    toast.error("Unable to set due date after departure date", {
                                                        description: "Business does not have payment terms. Due date must be on or before the departure date.",
                                                        duration: 5000,
                                                    });

                                                    // Reset to original value or today, whichever is earlier
                                                    const currentDueDate = form.getValues("dueDate");
                                                    const today = new Date();
                                                    const safeDate = currentDueDate < today ? currentDueDate : today;

                                                    form.setValue("dueDate", safeDate);
                                                    if (onChange) {
                                                        onChange({ dueDate: safeDate });
                                                    }
                                                    return;
                                                }

                                                // If validation passes, set the new date
                                                form.setValue("dueDate", selectedDate);
                                                if (onChange) {
                                                    onChange({ dueDate: selectedDate });
                                                }
                                            }}
                                            disabled={readOnly || loading}
                                            aria-invalid={!!form.formState.errors.dueDate}
                                        />
                                        {/* Days due calculation */}
                                        {form.watch("dueDate") && (() => {
                                            const today = new Date();
                                            const dueDate = form.watch("dueDate");
                                            const diffTime = dueDate.getTime() - today.getTime();
                                            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                                            if (diffDays === 0) {
                                                return (
                                                    <p className="text-sm text-orange-600 mt-1 font-medium">
                                                        Due today
                                                    </p>
                                                );
                                            } else if (diffDays > 0) {
                                                return (
                                                    <p className="text-sm text-green-600 mt-1">
                                                        Due in {diffDays} {diffDays === 1 ? 'day' : 'days'}
                                                    </p>
                                                );
                                            } else {
                                                return (
                                                    <p className="text-sm text-red-600 mt-1 font-medium">
                                                        Overdue by {Math.abs(diffDays)} {Math.abs(diffDays) === 1 ? 'day' : 'days'}
                                                    </p>
                                                );
                                            }
                                        })()}
                                        {form.formState.errors.dueDate && (
                                            <p className="text-sm text-red-500 mt-1">
                                                {form.formState.errors.dueDate.message}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <Separator />

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="poNumber" className="text-sm font-medium text-gray-700">
                                        PO Number
                                    </Label>
                                    <Input
                                        id="poNumber"
                                        {...form.register("poNumber")}
                                        readOnly={readOnly}
                                        disabled={loading}
                                        className="h-11"
                                        placeholder="Enter purchase order number (optional)"
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Payment Terms Card */}
                    <Card className="shadow-sm">
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <DollarSign className="h-5 w-5 text-yellow-600" />
                                Payment Terms
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="space-y-4">
                                <div className="flex items-start space-x-4 p-4 border rounded-lg bg-blue-50/50">
                                    <Checkbox
                                        id="depositRequired"
                                        checked={form.watch("depositRequired")}
                                        className="cursor-pointer mt-1"
                                        onCheckedChange={(checked) =>
                                            form.setValue("depositRequired", checked === true, { shouldDirty: true })
                                        }
                                        disabled={readOnly || loading}
                                    />
                                    <div className="flex-1 space-y-2">
                                        <Label htmlFor="depositRequired" className="text-sm font-medium cursor-pointer">
                                            Deposit Required
                                        </Label>
                                        <p className="text-sm text-gray-600">
                                            Check this if a deposit is required
                                        </p>
                                    </div>
                                </div>

                                {form.watch("depositRequired") && (
                                    <div className="ml-8 space-y-2 animate-in slide-in-from-left-2 duration-200">
                                        <Label htmlFor="depositDueDate" className="text-sm font-medium text-gray-700 flex items-center gap-2">
                                            <Calendar className="h-4 w-4" />
                                            Deposit Due Date
                                        </Label>
                                        <div>
                                            <DatePicker
                                                value={form.watch("depositDueDate") || null}
                                                onChange={(date) => {
                                                    const selectedDate = date === null ? undefined : date;

                                                    // Validate the selected deposit due date if a date is provided
                                                    if (selectedDate && !validateDueDate(selectedDate)) {
                                                        // Show alert for validation failure
                                                        toast.error("Unable to set deposit due date after departure date", {
                                                            description: "Business does not have payment terms. Deposit due date must be on or before the departure date.",
                                                            duration: 5000,
                                                        });

                                                        // Reset to original value or today, whichever is earlier
                                                        const currentDepositDueDate = form.getValues("depositDueDate");
                                                        const today = new Date();
                                                        const safeDate = currentDepositDueDate && currentDepositDueDate < today ? currentDepositDueDate : today;

                                                        form.setValue("depositDueDate", safeDate);
                                                        if (onChange) {
                                                            onChange({ depositDueDate: safeDate });
                                                        }
                                                        return;
                                                    }

                                                    // If validation passes or no date selected, set the value
                                                    form.setValue("depositDueDate", selectedDate);
                                                    if (onChange) {
                                                        onChange({ depositDueDate: selectedDate });
                                                    }
                                                }}
                                                disabled={readOnly || loading}
                                                aria-invalid={!!form.formState.errors.depositDueDate}
                                            />
                                            {/* Days due calculation for deposit */}
                                            {form.watch("depositDueDate") && (() => {
                                                const today = new Date();
                                                const depositDueDate = form.watch("depositDueDate");
                                                const diffTime = depositDueDate!.getTime() - today.getTime();
                                                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                                                if (diffDays === 0) {
                                                    return (
                                                        <p className="text-sm text-orange-600 mt-1 font-medium">
                                                            Deposit due today
                                                        </p>
                                                    );
                                                } else if (diffDays > 0) {
                                                    return (
                                                        <p className="text-sm text-green-600 mt-1">
                                                            Deposit due in {diffDays} {diffDays === 1 ? 'day' : 'days'}
                                                        </p>
                                                    );
                                                } else {
                                                    return (
                                                        <p className="text-sm text-red-600 mt-1 font-medium">
                                                            Deposit overdue by {Math.abs(diffDays)} {Math.abs(diffDays) === 1 ? 'day' : 'days'}
                                                        </p>
                                                    );
                                                }
                                            })()}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </form>

            {/* Customer Edit Dialog */}
            <Dialog open={isCustomerEditOpen} onOpenChange={setIsCustomerEditOpen}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Edit Customer Information</DialogTitle>
                    </DialogHeader>
                    <CustomerForm
                        defaultValues={customerData}
                        businesses={businesses}
                        onSubmit={handleCustomerEdit}
                        formId="edit-customer-form"
                    />
                    <div className="flex justify-end gap-3 pt-4 border-t">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setIsCustomerEditOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="edit-customer-form"
                            className="min-w-[120px]"
                        >
                            Save Changes
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default InvoiceForm;
