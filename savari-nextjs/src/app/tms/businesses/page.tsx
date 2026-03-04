"use client";

import { PlusCircle, SquarePen, Users } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { BusinessCustomersModal } from "~/components/features/businesses/BusinessCustomersModal";
import { BusinessForm } from "~/components/features/businesses/form";
import { StatusTabs } from "~/components/features/customers/shared/filter";
import { DataTable } from "~/components/features/shared/data-table";
import { SharedDialog } from "~/components/features/shared/dialog-box";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { generateBusinessSkeletonData } from "~/constants/Data";

import {
    useAddBusiness,
    useBusinesses,
    useEditBusiness,
} from "~/hooks/queries/use-businesses";

import type { CreateBusinessData } from "~/lib/validations";
import type { BusinessQueryParams } from "~/server/business";
import type { Business } from "~/types/business";

function BusinessesPage() {
    const [activeTab, setActiveTab] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [editBusiness, setEditBusiness] = useState<Business | null>(null);
    const [editSheetOpen, setEditSheetOpen] = useState(false);
    const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
    const [openCustomersDialog, setOpenCustomersDialog] = useState(false);
    const closeRef = useRef<HTMLButtonElement>(null)
    const [queryParams, setQueryParams] = useState<Partial<BusinessQueryParams>>({
        status: true,
        page: 1,
        limit: 10,
        sortBy: "createdAt",
        sortOrder: "desc",
    });

    const stableQueryParams = useMemo(
        () => ({
            ...queryParams,
            search: searchTerm.trim().length >= 2 ? searchTerm : undefined,
            status: activeTab,
        }),
        [queryParams, searchTerm, activeTab]
    );

    const businessesQuery = useBusinesses(stableQueryParams);
    const addMutation = useAddBusiness();
    const editMutation = useEditBusiness();

    const businesses = businessesQuery.data?.data || [];
    const pagination = businessesQuery.data?.meta || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
    };

    const displayData: Business[] = businessesQuery.isLoading
        ? generateBusinessSkeletonData()
        : businesses.map((b: Business) => ({
            ...b,
            phone: b.phone ?? "",
            email: b.email ?? "",
            addressLine1: b.addressLine1 ?? "",
            addressLine2: b.addressLine2 ?? "",
            city: b.city ?? "",
            postcode: b.postcode ?? "",
            country: b.country ?? "",
            paymentTerms: b.paymentTerms ?? false,
            quotes: b.quotes ?? 0,
            invoices: b.invoices ?? 0,
            bookings: b.bookings ?? 0,
        }));
    const handleCreateBusiness = useCallback(
        async (values: CreateBusinessData) => {
            try {
                await addMutation.mutateAsync(values);
                setFormOpen(false);
            } catch (error) {
            }
        },
        [addMutation]
    );

    const handleUpdateBusiness = useCallback(
        async (values: CreateBusinessData) => {
            if (!editBusiness) return;
            try {
                await editMutation.mutateAsync({ id: editBusiness.id, data: values });
                setEditSheetOpen(false);
                setEditBusiness(null);
            } catch (error) {
            }
        },
        [editBusiness, editMutation]
    );

    const handleSort = useCallback((sortBy: "name" | "createdAt" | "updatedAt") => {
        setQueryParams((prev: Partial<BusinessQueryParams>) => ({
            ...prev,
            sortBy,
            sortOrder:
                prev.sortBy === sortBy
                    ? prev.sortOrder === "asc"
                        ? "desc"
                        : "asc"
                    : "asc",
            page: 1,
        }));
    }, []);

    const handleStatusChange = useCallback((status: boolean) => {
        setActiveTab(status);
        setQueryParams((prev: Partial<BusinessQueryParams>) => ({ ...prev, status, page: 1 }));
    }, []);

    const handleSearch = useCallback((term: string) => {
        setSearchTerm(term);
        setQueryParams((prev: Partial<BusinessQueryParams>) => ({ ...prev, page: 1 }));
    }, []);

    const handlePageChange = useCallback((page: number) => {
        setQueryParams((prev: Partial<BusinessQueryParams>) => ({ ...prev, page }));
    }, []);

    const handlePageSizeChange = useCallback((newSize: number) => {
        setQueryParams((prev: Partial<BusinessQueryParams>) => ({ ...prev, limit: newSize, page: 1 }));
    }, []);

    const columns = useMemo(
        () => [
            {
                header: () => (
                    <button onClick={() => handleSort("name")} className="flex items-center gap-1">
                        Business Name
                        {queryParams.sortBy === "name" && (
                            <span>{queryParams.sortOrder === "asc" ? "↑" : "↓"}</span>
                        )}
                    </button>
                ),
                accessorKey: "name",
                cell: ({ row }: { row: { getValue: (key: string) => string } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-6 w-48" />
                    ) : (
                        row.getValue("name")
                    ),
            },
            {
                header: "Phone",
                accessorKey: "phone",
                cell: ({ row }: { row: { getValue: (key: string) => string } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-6 w-32" />
                    ) : (
                        row.getValue("phone")
                    ),
            },
            {
                header: "Email",
                accessorKey: "email",
                cell: ({ row }: { row: { getValue: (key: string) => string } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-6 w-64" />
                    ) : (
                        row.getValue("email")
                    ),
            },
            {
                header: "Quotes",
                accessorKey: "quotes",
                cell: ({ row }: { row: { getValue: (key: string) => number } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-6 w-12" />
                    ) : (
                        <span className="cursor-pointer hover:underline">{row.getValue("quotes")}</span>
                    ),
            },
            {
                header: "Invoices",
                accessorKey: "invoices",
                cell: ({ row }: { row: { getValue: (key: string) => number } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-6 w-12" />
                    ) : (
                        <span className="cursor-pointer hover:underline">{row.getValue("invoices")}</span>
                    ),
            },
            {
                header: "Bookings",
                accessorKey: "bookings",
                cell: ({ row }: { row: { getValue: (key: string) => number } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-6 w-12" />
                    ) : (
                        <span className="cursor-pointer hover:underline">{row.getValue("bookings")}</span>
                    ),
            },
            {
                header: "Customers",
                id: "customers",
                cell: ({ row }: { row: { original: Business } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-9 w-9 rounded-md" />
                    ) : (
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={() => {
                                setSelectedBusiness(row.original);
                                setOpenCustomersDialog(true);
                            }}
                            className="cursor-pointer"
                            title="View Customers"
                        >
                            <Users className="w-5 h-5" />
                        </Button>
                    ),
            },
            {
                header: "Status",
                accessorKey: "status",
                cell: ({ row }: { row: { getValue: (key: string) => boolean } }) => {
                    if (businessesQuery.isLoading)
                        return <Skeleton className="h-6 w-16 rounded-full" />;

                    const status = row.getValue("status");
                    return (
                        <span
                            className={`rounded-full px-2 py-1 text-xs ${status ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"
                                }`}
                        >
                            {status ? "Active" : "Inactive"}
                        </span>
                    );
                },
            },
            {
                header: "Action",
                id: "actions",
                cell: ({ row }: { row: { original: Business } }) =>
                    businessesQuery.isLoading ? (
                        <Skeleton className="h-9 w-20" />
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setEditBusiness(row.original);
                                setEditSheetOpen(true);
                            }}
                            className="cursor-pointer text-black"
                        >
                            <SquarePen className="h-4 w-4 text-black" />
                            <span className="text-black">Edit</span>
                        </Button>
                    ),
            },
        ],
        [businessesQuery.isLoading, queryParams.sortBy, queryParams.sortOrder]
    );

    if (businessesQuery.isError) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <p className="text-red-600 mb-2">Failed to load businesses</p>
                    <p className="text-gray-500 text-sm">
                        {businessesQuery.error?.message}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Businesses</h1>
                    <p className="text-muted-foreground">
                        Manage your business database and track their activity.
                    </p>
                </div>
                <Button onClick={() => setFormOpen(true)}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Business
                </Button>
            </div>

            <StatusTabs
                value={activeTab}
                onValueChange={handleStatusChange}
                onSearch={handleSearch}
                placeholder="Search Businesses..."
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

            {selectedBusiness && (
                <BusinessCustomersModal
                    open={openCustomersDialog}
                    onOpenChange={(open) => {
                        setOpenCustomersDialog(open);
                        if (!open) setSelectedBusiness(null);
                    }}
                    businessName={selectedBusiness.name}
                    businessId={selectedBusiness.id}
                />
            )}
            <SharedDialog
                title="Add New Business"
                open={formOpen}
                onOpenChange={setFormOpen}
                isSubmitting={addMutation.isPending}
                submitLabel="Create Business"
                formId="business-form"
            >
                <BusinessForm
                    onSubmit={handleCreateBusiness}
                    isLoading={addMutation.isPending}
                />
            </SharedDialog>



            <SharedDialog
                title="Edit Business"
                open={editSheetOpen}
                onOpenChange={(open) => {
                    setEditSheetOpen(open);
                    if (!open) setEditBusiness(null);
                }}
                isSubmitting={editMutation.isPending}
                submitLabel="Update Business"
                formId="business-form"
            >
                {editBusiness && (
                    <BusinessForm
                        defaultValues={{
                            name: editBusiness.name,
                            email: editBusiness.email ?? "",
                            phone: editBusiness.phone ?? "",
                            status: editBusiness.status,
                            addressLine1: editBusiness.addressLine1 ?? "",
                            addressLine2: editBusiness.addressLine2 ?? "",
                            city: editBusiness.city ?? "",
                            postcode: editBusiness.postcode ?? "",
                            country: editBusiness.country ?? "",
                            paymentTerms: editBusiness.paymentTerms,
                            groupedInvoice: editBusiness.groupedInvoice ?? false,
                        }}
                        onSubmit={handleUpdateBusiness}
                        isLoading={editMutation.isPending}
                    />
                )}
            </SharedDialog>
        </div>
    );
}

export default BusinessesPage;
