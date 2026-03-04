"use client"

import { EllipsisVertical, PlusCircle } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { DriverForm } from "~/components/features/drivers/form";
import { UpdateDriverPinForm } from '~/components/features/drivers/update-pin-form';
import { DataTable } from "~/components/features/shared/data-table";
import { SharedDialog } from "~/components/features/shared/dialog-box";
import { StatusTabs } from "~/components/features/vehicles/shared/filter";
import { Button } from "~/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "~/components/ui/dropdown-menu";
import { Skeleton } from "~/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { useAddDriver, useDrivers, useEditDriver, useSendDriverPinEmail, useUpdateDriverPin } from "~/hooks";
import { type Driver, type DriverFormValues } from "~/types/entities/drivers";

function DriversPage() {
    // State for filters and UI
    const [activeTab, setActiveTab] = useState<"Active" | "Inactive" | "All">("Active");
    const [searchTerm, setSearchTerm] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [viewDriver, setViewDriver] = useState<Driver | null>(null);
    const [viewSheetOpen, setViewSheetOpen] = useState(false);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
    });
    const [updatePinOpen, setUpdatePinOpen] = useState(false)
    const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null)
    const updatePinMutation = useUpdateDriverPin();
    const sendDriverPinEmail = useSendDriverPinEmail();

    // Handle search changes (now properly debounced in StatusTabs component)
    const handleSearchChange = useCallback((term: string) => {
        setSearchTerm(term);
        setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page on search
    }, []);

    const handleEmailSend = useCallback((driver: Driver) => {
        if (!driver.pin) {
            toast.error("Driver PIN is not set");
            return;
        }

        sendDriverPinEmail.mutate({
            driver: {
                firstName: driver.firstName,
                email: driver.email,
                status: driver.status,
            },
            pin: driver.pin,
        });
    }, [sendDriverPinEmail]);

    const handlePinUpdate = (values: { newPin: string }) => {
        if (!selectedDriver) return;

        updatePinMutation.mutate(
            { id: selectedDriver.id.toString(), newPin: values.newPin },
            {
                onSuccess: () => {
                    setUpdatePinOpen(false);
                }
            }
        );
    };
    // Memoized query parameters to prevent unnecessary re-renders
    const queryParams = useMemo(() => ({
        page: pagination.page,
        limit: pagination.limit,
        status: activeTab,
        search: searchTerm || undefined,
    }), [pagination.page, pagination.limit, activeTab, searchTerm]);

    // ✅ TanStack Query hooks
    const {
        data: driversData,
        isLoading,
        error,
        refetch,
        isRefetching,
        isFetching,
    } = useDrivers(queryParams);

    const addDriverMutation = useAddDriver();
    const editDriverMutation = useEditDriver();


    // Handle form submissions
    const handleSubmit = async (values: DriverFormValues) => {
        addDriverMutation.mutate(values, {
            onSuccess: () => {
                setFormOpen(false);
            },
        });
    };

    const handleUpdate = async (values: DriverFormValues) => {
        if (!viewDriver) return;

        editDriverMutation.mutate(
            { id: viewDriver.id.toString(), data: values },
            {
                onSuccess: () => {
                    setViewSheetOpen(false);
                },
            }
        );
    };

    // Handle pagination changes
    const handlePageChange = useCallback((newPage: number) => {
        setPagination(prev => ({ ...prev, page: newPage }));
    }, []);

    const handlePageSizeChange = useCallback((newSize: number) => {
        setPagination({ page: 1, limit: newSize });
    }, []);

    // Handle tab changes
    const handleTabChange = useCallback((value: string) => {
        const newTab = value === "active" ? "Active" : value === "inactive" ? "Inactive" : "All";
        setActiveTab(newTab);
        setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page on filter change
    }, []);

    function extractDriverFormValues(driver: Driver): Partial<DriverFormValues> {
        return {
            firstName: driver.firstName ?? "",
            lastName: driver.lastName ?? "",
            phoneNumber: driver.phoneNumber ?? "",
            email: driver.email ?? "",
            pin: "",
            confirmPin: "",
            addressLine1: driver.addressLine1 ?? "",
            addressLine2: driver.addressLine2 ?? "",
            city: driver.city ?? "",
            postcode: driver.postcode ?? "",
            country: driver.country ?? "",
            status: driver.status ?? "Active",
        };
    }

    // Memoized table columns for performance
    const columns = useMemo(() => [
        {
            header: "Driver Name",
            accessorKey: "firstName",
            cell: ({ row }: { row: { original: Driver } }) => {
                const driver = row.original;
                return `${driver.firstName} ${driver.lastName || ''}`.trim();
            }
        },
        {
            header: "Phone Number",
            accessorKey: "phoneNumber",
        },
        {
            header: "Email",
            accessorKey: "email",
        },
        {
            header: "Address",
            accessorKey: "addressLine1",
            cell: ({ row }: { row: { original: Driver } }) => {
                const driver = row.original;
                const fullAddress = [driver.addressLine1, driver.addressLine2]
                    .filter(Boolean)
                    .join(", ");
                return fullAddress;
            }
        },
        {
            header: "City",
            accessorKey: "city",
        },
        {
            header: "Postcode",
            accessorKey: "postcode",
        },
        {
            header: "Country",
            accessorKey: "country",
        },
        {
            header: "Last Login",
            accessorKey: "lastLoginAt",
            cell: ({ row }: { row: { original: Driver } }) => {
                const { lastLoginAt } = row.original;
                if (!lastLoginAt) return "-";

                // Handle both string and Date inputs gracefully
                const dateObj = lastLoginAt instanceof Date ? lastLoginAt : new Date(lastLoginAt);

                // Guard against invalid dates
                return isNaN(dateObj.getTime()) ? "-" : dateObj.toLocaleString();
            },
        },
        {
            header: "Status",
            accessorKey: "status",
            cell: ({ row }: { row: { getValue: (key: string) => string } }) => {
                const status = row.getValue("status");
                return (
                    <span className={`px-2 py-1 rounded-full text-xs ${status === "Active" ? "bg-green-100 text-green-800" :
                        status === "Maintenance" ? "bg-amber-100 text-amber-800" :
                            "bg-gray-100 text-gray-800"
                        }`}>
                        {status}
                    </span>
                );
            }
        },
        {
            header: "Action",
            id: "actions",
            cell: ({ row }: { row: { original: Driver } }) => {
                const driver = row.original;
                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger><EllipsisVertical className="w-5 h-5 cursor-pointer" /> </DropdownMenuTrigger>
                        <DropdownMenuContent>
                            <DropdownMenuItem onClick={() => {
                                setViewDriver(driver);
                                setViewSheetOpen(true);
                            }}
                                className=" cursor-pointer">Edit</DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={() => {
                                    setSelectedDriver(driver)
                                    setUpdatePinOpen(true)
                                }}
                                className="cursor-pointer"
                            >
                                Update Pin
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={() => {
                                    handleEmailSend(driver);
                                }}
                                disabled={sendDriverPinEmail.isPending}
                                className="cursor-pointer"
                            >
                                Send Invite
                            </DropdownMenuItem>

                        </DropdownMenuContent>
                    </DropdownMenu >
                );
            },
        },
    ], [handleEmailSend, sendDriverPinEmail.isPending]);

    // Handle error state
    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
                <p className="text-red-500">Failed to load drivers: {error.message}</p>
                <Button
                    onClick={() => refetch()}
                    disabled={isRefetching}
                    variant="outline"
                >
                    {isRefetching ? "Retrying..." : "Try Again"}
                </Button>
            </div>
        );
    }

    const drivers = (driversData?.data || []) as unknown as Driver[];
    const meta = driversData?.meta || { total: 0, totalPages: 0, page: 1, limit: 10 };

    return (
        <section className="drivers-page">
            <article className="drivers-container">
                <div className="drivers-wrapper">
                    <section className="drivers-sections">
                        <article className="drivers-header flex items-center py-4 justify-between">
                            <div>
                                <h1 className="text-3xl font-bold tracking-tight">Drivers <span className="text-md text-primary font-semibold">({meta.total})</span></h1>
                                <p className="text-muted-foreground">
                                    Manage your Drivers database and track their activity.
                                </p>
                            </div>

                            {/*Add-Dialog Box*/}

                            <SharedDialog
                                title="Add New Driver"
                                open={formOpen}
                                onOpenChange={setFormOpen}
                                isSubmitting={addDriverMutation.isPending}
                                submitLabel="Create Driver"
                                formId="add-driver-form"
                            >
                                <DriverForm
                                    onSubmit={handleSubmit}
                                    isSubmitting={addDriverMutation.isPending}
                                    formId="add-driver-form"
                                />
                            </SharedDialog>
                            <Button onClick={() => setFormOpen(true)} className="cursor-pointer">
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Add Driver
                            </Button>

                            {/*Edit-Dialog Box*/}

                            <SharedDialog
                                title="Edit Driver"
                                open={viewSheetOpen}
                                onOpenChange={setViewSheetOpen}
                                isSubmitting={editDriverMutation.isPending}
                                submitLabel="Update Driver"
                                formId="edit-driver-form"
                            >
                                {viewDriver && (
                                    <DriverForm
                                        defaultValues={extractDriverFormValues(viewDriver)}
                                        onSubmit={handleUpdate}
                                        readOnly={false}
                                        isEditMode={true}
                                        isSubmitting={editDriverMutation.isPending}
                                        formId="edit-driver-form"
                                    />
                                )}
                            </SharedDialog>

                            {/* update-pin dialog box */}
                            <SharedDialog
                                title="Update Driver PIN"
                                open={updatePinOpen}
                                onOpenChange={setUpdatePinOpen}
                                isSubmitting={updatePinMutation.isPending}
                                submitLabel="Update PIN"
                                formId="update-pin-form"
                                width="350px"
                            >
                                {selectedDriver && (
                                    <UpdateDriverPinForm
                                        onSubmit={handlePinUpdate}
                                        formId="update-pin-form"
                                        isSubmitting={updatePinMutation.isPending}
                                    />
                                )}
                            </SharedDialog>
                        </article>

                        <article className="drivers-filter py-2">
                            <StatusTabs
                                value={activeTab.toLowerCase()}
                                onValueChange={handleTabChange}
                                onSearch={handleSearchChange}
                                searchPlaceholder="Search drivers by name, email, phone, or address..."
                            />
                        </article>

                        <article className="drivers-table py-2">
                            {isLoading ? (
                                <div className="w-full border border-gray-200 rounded-md p-1">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                {columns.map((column, index) => (
                                                    <TableHead key={index}>
                                                        <Skeleton className="h-4 w-[80%]" />
                                                    </TableHead>
                                                ))}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {Array.from({ length: 10 }).map((_, rowIndex) => (
                                                <TableRow key={rowIndex}>
                                                    {columns.map((column, colIndex) => (
                                                        <TableCell key={colIndex}>
                                                            <Skeleton className="h-4 w-[80%]" />
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            ) : (
                                <DataTable
                                    data={drivers}
                                    columns={columns}
                                    serverPagination={{
                                        pageIndex: meta.page,
                                        pageSize: meta.limit || pagination.limit,
                                        pageCount: meta.totalPages,
                                        total: meta.total,
                                        onPageChange: handlePageChange,
                                        onPageSizeChange: handlePageSizeChange,
                                    }}
                                />
                            )}
                        </article>


                    </section>
                </div>
            </article>
        </section>
    );
}

export default DriversPage;    