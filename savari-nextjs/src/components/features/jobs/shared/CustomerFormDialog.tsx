"use client";

import { Loader2 } from "lucide-react";
import { useRef } from "react";
import { CustomerForm } from "~/components/features/customers/form";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";
import type { CreateCustomerData } from "~/lib/validations/customer";
import type { Customer } from "~/types";
import type { Business } from "~/types/business";

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    businesses: Business[];
    loading: boolean;
    loadingBusinesses: boolean;
    onSubmit: (values: CreateCustomerData) => Promise<void>;
    customer?: Customer; // Make customer optional for create mode
    prefilledEmail?: string; // Add prefilled email prop
}

export default function CustomerFormDialog({
    open,
    onOpenChange,
    businesses,
    loading,
    loadingBusinesses,
    onSubmit,
    customer,
    prefilledEmail
}: Props) {
    const closeRef = useRef<HTMLButtonElement>(null);


    const handleSubmit = async (values: CreateCustomerData) => {
        try {
            await onSubmit(values);
            // Close dialog by updating the open state directly
            onOpenChange(false);
        } catch (error) {
            // Re-throw the error to allow upstream handling
            throw error;
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="">
                <DialogHeader>
                    <DialogTitle>
                        {customer ? "Edit Customer" : "Add New Customer"}
                    </DialogTitle>
                </DialogHeader>

                <CustomerForm
                    onSubmit={handleSubmit}
                    businesses={businesses}
                    loading={loading}
                    loadingBusinesses={loadingBusinesses}
                    defaultValues={customer ? {
                        firstName: customer.firstName,
                        lastName: customer.lastName,
                        email: customer.email,
                        phone: customer.phone,
                        businessId: customer.businessId,
                        addressLine1: customer.addressLine1,
                        addressLine2: customer.addressLine2,
                        city: customer.city,
                        postcode: customer.postcode,
                        country: customer.country,
                        status: customer.status,
                    } : prefilledEmail ? {
                        email: prefilledEmail,
                    } : undefined}
                    formId="customer-form"
                />
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline" ref={closeRef}>
                            Cancel
                        </Button>
                    </DialogClose>
                    <Button
                        type="submit"
                        form="customer-form"
                        disabled={loading}
                        className="min-w-[120px]"
                    >
                        {loading && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                        {loading
                            ? customer ? "Updating..." : "Saving..."
                            : customer ? "Update Customer" : "Add Customer"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}