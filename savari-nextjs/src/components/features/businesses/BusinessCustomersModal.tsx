"use client";

import { DataTable } from "~/components/features/shared/data-table";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Skeleton } from "~/components/ui/skeleton";
import { useBusinessCustomers } from "~/hooks/queries/use-businesses";

// Type that matches the actual database schema return type
interface BusinessCustomer {
    id: string;
    operatorId: string;
    businessId: string | null;
    firstName: string;
    lastName: string | null;
    email: string;
    phone: string | null;
    addressLine1: string | null;
    addressLine2: string | null;
    city: string | null;
    postcode: string | null;
    country: string | null;
    notes: string | null;
    status: boolean;
    quotes: number | null;
    invoices: number | null;
    bookings: number | null;
    createdBy: string;
    updatedBy: string;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    businessName: string;
    businessId: string;
}

export function BusinessCustomersModal({ open, onOpenChange, businessName, businessId }: Props) {
    const {
        data: customers = [],
        isLoading,
        error,
        refetch
    } = useBusinessCustomers(businessId);

    const columns = [
        {
            header: "Name",
            accessorKey: "name",
            cell: ({ row }: { row: { original: BusinessCustomer } }) => {
                const customer = row.original;
                return `${customer.firstName} ${customer.lastName || ''}`.trim();
            },
        },
        {
            header: "Phone",
            accessorKey: "phone",
            cell: ({ row }: { row: { original: BusinessCustomer } }) => {
                return row.original.phone || '-';
            },
        },
        {
            header: "Email",
            accessorKey: "email",
        },
        {
            header: "Quotes",
            accessorKey: "quotes",
            cell: ({ row }: { row: { original: BusinessCustomer } }) => {
                return row.original.quotes ?? 0;
            },
        },
        {
            header: "Invoices",
            accessorKey: "invoices",
            cell: ({ row }: { row: { original: BusinessCustomer } }) => {
                return row.original.invoices ?? 0;
            },
        },
        {
            header: "Bookings",
            accessorKey: "bookings",
            cell: ({ row }: { row: { original: BusinessCustomer } }) => {
                return row.original.bookings ?? 0;
            },
        },
        {
            header: "Status",
            accessorKey: "status",
            cell: ({ row }: { row: { original: BusinessCustomer } }) => {
                const status = row.original.status ? "Active" : "Inactive";
                return (
                    <span className={`px-2 py-1 rounded-full text-xs ${status === "Active"
                        ? "bg-green-100 text-green-800"
                        : "bg-gray-100 text-gray-800"
                        }`}>
                        {status}
                    </span>
                );
            }
        },
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="w-full sm:max-w-5xl p-6 max-w-5xl">
                <DialogHeader>
                    <DialogTitle>
                        Customers of <span className="font-semibold">{businessName}</span>
                    </DialogTitle>
                </DialogHeader>

                {isLoading ? (
                    <div className="space-y-4">
                        {[...Array(5)].map((_, i) => (
                            <div key={i} className="flex items-center space-x-4">
                                <Skeleton className="h-12 w-full" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="text-red-500 p-4 rounded bg-red-50">
                        {error instanceof Error ? error.message : 'Failed to fetch customers'}
                        <Button
                            variant="outline"
                            className="ml-4 cursor-pointer"
                            onClick={() => refetch()}
                        >
                            Retry
                        </Button>
                    </div>
                ) : customers.length === 0 ? (
                    <div className="text-center p-8">
                        <p className="text-gray-500">No customers found for this business</p>
                        <Button
                            variant="outline"
                            className="mt-4 cursor-pointer"
                            onClick={() => refetch()}
                        >
                            Refresh
                        </Button>
                    </div>
                ) : (
                    <DataTable
                        data={customers}
                        columns={columns}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}