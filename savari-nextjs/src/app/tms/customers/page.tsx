"use client";

import { useQuery } from "@tanstack/react-query";
import { Loader2, PlusCircle, SquarePen } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { CustomerForm } from "~/components/features/customers/form";
import { StatusTabs } from "~/components/features/customers/shared/filter";
import { DataTable } from "~/components/features/shared/data-table";
import { Button } from "~/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogFooter,
    DialogHeader, DialogTitle
} from "~/components/ui/dialog";
import { Skeleton } from "~/components/ui/skeleton";
import { generateCustomerSkeletonData } from "~/constants/Data";
import { useAddCustomer, useCustomers, useEditCustomer } from "~/hooks";
import type { Customer } from "~/lib/types/customer";
import { type CreateCustomerData } from "~/lib/validations/customer";
import { getPaginatedBusinesses } from "~/server/business";
import { type CustomerQueryParams } from "~/server/customers";

type QueryParams = CustomerQueryParams;

function CustomersPage() {
    // State management
    const closeRef = useRef<HTMLButtonElement>(null);
    const [activeTab, setActiveTab] = useState<boolean>(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [editCustomer, setEditCustomer] = useState<Customer | null>(null);
    const [editSheetOpen, setEditSheetOpen] = useState(false);
    const [queryParams, setQueryParams] = useState<Partial<CustomerQueryParams>>({
        status: true,
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
    });

    // Stable query parameters to prevent infinite re-renders
    const stableQueryParams = useMemo(() => ({
        ...queryParams,
        search: searchTerm.trim().length >= 2 ? searchTerm : undefined,
        status: activeTab,
    }), [queryParams, searchTerm, activeTab]);

    // Data fetching with TanStack Query
    const customersQuery = useCustomers(stableQueryParams);
    const businessesQuery = useQuery({
        queryKey: ["businesses"],
        queryFn: async () => {
            try {
                const result = await getPaginatedBusinesses({});
                return result?.data || [];
            } catch (error) {
                return [];
            }
        },
        staleTime: 1000 * 60 * 5,
        retry: 1,
    });

    // Mutations
    const addMutation = useAddCustomer();
    const editMutation = useEditCustomer();

    // Derived state
    const customers = customersQuery.data?.data || [];
    const pagination = customersQuery.data?.meta || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
    };
    const businesses = businessesQuery.data || [];
    const displayData = customersQuery.isLoading ? generateCustomerSkeletonData() : (customers as Customer[]);

    // Event handlers with useCallback
    const handleCreateCustomer = useCallback(async (values: CreateCustomerData) => {
        try {
            await addMutation.mutateAsync(values);
            setFormOpen(false);
        } catch (error) {
        }
    }, [addMutation]);

    const handleUpdateCustomer = useCallback(async (values: CreateCustomerData) => {
        if (!editCustomer) return;
        try {
            await editMutation.mutateAsync({ id: editCustomer.id, data: values });
            setEditSheetOpen(false);
            setEditCustomer(null);
        } catch (error) {
        }
    }, [editCustomer, editMutation]);

    const handleSort = useCallback((sortBy: "firstName" | "lastName" | "email" | "createdAt" | "updatedAt") => {
        setQueryParams((prev: Partial<QueryParams>) => ({
            ...prev,
            sortBy,
            sortOrder: prev.sortBy === sortBy ? (prev.sortOrder === "asc" ? "desc" : "asc") : "asc",
            page: 1,
        }));
    }, []);

    const handleStatusChange = useCallback((status: boolean) => {
        setActiveTab(status);
        setQueryParams((prev: Partial<QueryParams>) => ({ ...prev, status, page: 1 }));
    }, []);

    const handleSearch = useCallback((term: string) => {
        setSearchTerm(term);
        setQueryParams((prev: Partial<QueryParams>) => ({ ...prev, page: 1 }));
    }, []);

    const handlePageChange = useCallback((page: number) => {
        setQueryParams((prev: Partial<QueryParams>) => ({ ...prev, page }));
    }, []);
    const handlePageSizeChange = useCallback((limit: number) => {
        setQueryParams((prev: Partial<QueryParams>) => ({
            ...prev,
            limit,
            page: 1,
        }));
    }, []);
    // Stable column definition
    const columns = useMemo(() => [
        {
            header: () => (
                <button onClick={() => handleSort("firstName")} className="flex items-center gap-1">
                    Customer Name
                    {queryParams.sortBy === "firstName" && (
                        <span>{queryParams.sortOrder === "asc" ? "↑" : "↓"}</span>
                    )}
                </button>
            ),
            accessorKey: "firstName",
            cell: ({ row }: any) => {
                if (customersQuery.isLoading) return <Skeleton className="h-6 w-48" />;
                const firstName = row.getValue("firstName") || "";
                const lastName = row.original.lastName || "";
                const fullName = `${firstName} ${lastName}`.trim();
                return fullName || firstName;
            },
        },
        {
            header: "Phone",
            accessorKey: "phone",
            cell: ({ row }: any) => customersQuery.isLoading ? <Skeleton className="h-6 w-32" /> : row.getValue("phone") || '-',
        },
        {
            header: "Email",
            accessorKey: "email",
            cell: ({ row }: any) => customersQuery.isLoading ? <Skeleton className="h-6 w-64" /> : row.getValue("email") || '-',
        },
        {
            header: "Quotes",
            accessorKey: "quotes",
            cell: ({ row }: any) => customersQuery.isLoading ? <Skeleton className="h-6 w-8" /> : (
                <span className="cursor-pointer hover:underline">{row.getValue("quotes")}</span>
            ),
        },
        {
            header: "Invoices",
            accessorKey: "invoices",
            cell: ({ row }: any) => customersQuery.isLoading ? <Skeleton className="h-6 w-8" /> : (
                <span className="cursor-pointer hover:underline">{row.getValue("invoices")}</span>
            ),
        },
        {
            header: "Bookings",
            accessorKey: "bookings",
            cell: ({ row }: any) => customersQuery.isLoading ? <Skeleton className="h-6 w-8" /> : (
                <span className="cursor-pointer hover:underline">{row.getValue("bookings")}</span>
            ),
        },
        {
            header: "Linked Business",
            accessorKey: "business.name",
            cell: ({ row }: any) => {
                if (customersQuery.isLoading) return <Skeleton className="h-6 w-24" />;
                const businessName = row.original.business?.name ?? null;
                return (
                    <Button variant="link" className="p-0 h-auto font-normal">
                        {businessName ? businessName : "No business linked"}
                    </Button>
                );
            },
        },
        {
            header: "Status",
            accessorKey: "status",
            cell: ({ row }: any) => {
                if (customersQuery.isLoading) return <Skeleton className="h-6 w-16" />;
                const status = row.getValue("status");
                return (
                    <span className={`px-2 py-1 rounded-full text-xs ${status ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}`}>
                        {status ? "Active" : "Inactive"}
                    </span>
                );
            }
        },
        {
            header: "Action",
            id: "actions",
            cell: ({ row }: any) => {
                if (customersQuery.isLoading) return <Skeleton className="h-9 w-20" />;
                return (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            setEditCustomer(row.original);
                            setEditSheetOpen(true);
                        }}
                        className="cursor-pointer text-black"
                    >
                        <SquarePen className="h-4 w-4 text-black" />
                        <span className="text-black">Edit</span>
                    </Button>
                );
            },
        },
    ], [customersQuery.isLoading, queryParams.sortBy, queryParams.sortOrder, businesses, handleSort]);

    // Error handling
    if (customersQuery.isError) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <p className="text-red-600 mb-2">Failed to load customers</p>
                    <p className="text-gray-500 text-sm">{customersQuery.error?.message}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Customers</h1>
                    <p className="text-muted-foreground">
                        Manage your customer database and track their activity.
                    </p>
                </div>
                <Button onClick={() => setFormOpen(true)}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Customer
                </Button>
            </div>

            <StatusTabs
                value={activeTab}
                onValueChange={handleStatusChange}
                onSearch={handleSearch}
            />

            <DataTable
                columns={columns}
                data={displayData}
                serverPagination={{
                    pageIndex: pagination.page,
                    pageSize: pagination.limit,
                    pageCount: pagination.totalPages,
                    total: pagination.total,
                    onPageChange: handlePageChange,
                    onPageSizeChange: handlePageSizeChange,
                }}
            />

            <Dialog open={formOpen} onOpenChange={setFormOpen}>
                <DialogContent >
                    <DialogHeader>
                        <DialogTitle>Add New Customer</DialogTitle>
                    </DialogHeader>
                    <CustomerForm
                        onSubmit={handleCreateCustomer}
                        businesses={businesses as any}
                        loading={addMutation.isPending}
                        loadingBusinesses={businessesQuery.isLoading}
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
                            disabled={addMutation.isPending}
                            className="min-w-[120px]"
                        >
                            {addMutation.isPending && (
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            )}
                            {addMutation.isPending ? "Saving..." : "Add Customer"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>


            <Dialog
                open={editSheetOpen}
                onOpenChange={(open) => {
                    setEditSheetOpen(open);
                    if (!open) setEditCustomer(null);
                }}
            >
                <DialogContent >
                    <DialogHeader>
                        <DialogTitle>Edit Customer</DialogTitle>
                    </DialogHeader>
                    {editCustomer && (
                        <>
                            <CustomerForm
                                defaultValues={{
                                    firstName: editCustomer.firstName,
                                    lastName: editCustomer.lastName,
                                    phone: editCustomer.phone,
                                    email: editCustomer.email,
                                    businessId: editCustomer.businessId,
                                    addressLine1: editCustomer.addressLine1,
                                    addressLine2: editCustomer.addressLine2,
                                    city: editCustomer.city,
                                    postcode: editCustomer.postcode,
                                    country: editCustomer.country,
                                    status: editCustomer.status,
                                }}
                                onSubmit={handleUpdateCustomer}
                                businesses={businesses as any}
                                loading={editMutation.isPending}
                                loadingBusinesses={businessesQuery.isLoading}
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
                                    disabled={editMutation.isPending}
                                    className="min-w-[120px]"
                                >
                                    {editMutation.isPending && (
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                    )}
                                    {editMutation.isPending ? "Saving..." : "Update Customer"}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

        </div>
    );
}

export default CustomersPage;