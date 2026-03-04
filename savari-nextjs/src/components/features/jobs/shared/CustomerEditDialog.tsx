// components/features/customers/CustomerEditDialog.tsx
"use client";

import { Loader2 } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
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
import { useEditCustomer } from "~/hooks/queries/use-customers";
import type { Customer } from "~/types";
import type { Business } from "~/types/business";
;

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    businesses: Business[];
    customer: Customer;
    onSuccess?: () => void;
}

export function CustomerEditDialog({
    open,
    onOpenChange,
    businesses,
    customer,
    onSuccess,
}: Props) {
    const closeRef = useRef<HTMLButtonElement>(null);
    const editCustomerMutation = useEditCustomer();

    const handleSubmit = async (values: any) => {
        try {
            if (!customer.id) {
                toast.error("Customer ID is missing. Cannot update customer.");
                return;
            }

            await editCustomerMutation.mutateAsync({
                id: customer.id,
                data: values,
            });

            toast.success("Customer information updated successfully!");
            onOpenChange(false);

            if (onSuccess) {
                onSuccess();
            }
        } catch (error) {
            console.error('Failed to update customer:', error);
            toast.error("Failed to update customer information. Please try again.");
            throw error;
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Edit Customer Information</DialogTitle>
                </DialogHeader>

                <CustomerForm
                    onSubmit={handleSubmit}
                    businesses={businesses}
                    loading={editCustomerMutation.isPending}
                    loadingBusinesses={false} // Assuming businesses are already loaded
                    defaultValues={{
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
                    }}
                    formId="edit-customer-form"
                />

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline" ref={closeRef}>
                            Cancel
                        </Button>
                    </DialogClose>
                    <Button
                        type="submit"
                        form="edit-customer-form"
                        disabled={editCustomerMutation.isPending}
                        className="min-w-[120px]"
                    >
                        {editCustomerMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                        {editCustomerMutation.isPending ? "Updating..." : "Update Customer"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}