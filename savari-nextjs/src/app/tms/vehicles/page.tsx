"use client"

import { debounce } from "lodash";
import { PlusCircle, SquarePen } from "lucide-react";
import { useCallback, useState } from "react";
import { DataTable } from "~/components/features/shared/data-table";
import { SharedDialog } from "~/components/features/shared/dialog-box";
import { VehicleForm } from "~/components/features/vehicles/form";
import { StatusTabs } from "~/components/features/vehicles/shared/filter";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { useAddVehicle, useEditVehicle, useVehicles } from "~/hooks";
import { useVehicleClasses } from "~/hooks/queries/use-vehicle-classes";
import { useVehicleTypes } from "~/hooks/queries/use-vehicle-types";
import { type Vehicle, type VehicleFormValues } from "~/types/entities/vehicles";

function VehiclesPage() {
    // State for filters and UI
    const [activeTab, setActiveTab] = useState<"Active" | "Inactive" | "All">("Active");
    const [searchTerm, setSearchTerm] = useState("");
    const [formOpen, setFormOpen] = useState(false);
    const [viewVehicle, setViewVehicle] = useState<Vehicle | null>(null);
    const [viewSheetOpen, setViewSheetOpen] = useState(false);
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
    });
    // for vehicle class & type names
    const { data: vehicleClasses = [] } = useVehicleClasses();
    const { data: vehicleTypes = [] } = useVehicleTypes();

    // filtering the vehicle class based on the id
    const getClassNameById = (id: string) => {
        return vehicleClasses.find(cls => cls.id === id)?.name || id;
    };
    // filtering the vehicle type based on the id
    const getTypeNameById = (id: string) => {
        return vehicleTypes.find(type => type.id === id)?.name || id;
    };


    // Debounced search
    const debouncedSearch = useCallback(
        debounce((term: string) => {
            setSearchTerm(term);
            setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page on search
        }, 500),
        []
    );

    // ✅ TanStack Query hooks
    const {
        data: vehiclesData,
        isLoading,
        error,
        refetch,
        isRefetching,
    } = useVehicles({
        page: pagination.page,
        limit: pagination.limit,
        status: activeTab,
        search: searchTerm || undefined,
    });

    const addVehicleMutation = useAddVehicle();
    const editVehicleMutation = useEditVehicle();

    // Handle form submissions
    const handleAddVehicle = async (values: VehicleFormValues) => {
        addVehicleMutation.mutate(values, {
            onSuccess: () => {
                setFormOpen(false);
            },
        });
    };

    const handleUpdateVehicle = async (values: VehicleFormValues) => {
        if (!viewVehicle) return;

        editVehicleMutation.mutate(
            { id: viewVehicle.id.toString(), data: values },
            {
                onSuccess: () => {
                    setViewSheetOpen(false);
                },
            }
        );
    };

    // Handle pagination changes
    const handlePageChange = (newPage: number) => {
        setPagination(prev => ({ ...prev, page: newPage }));
    };

    const handlePageSizeChange = (newSize: number) => {
        setPagination({ page: 1, limit: newSize });
    };

    // Table columns
    const columns = [
        {
            header: "Vehicle Nickname",
            accessorKey: "nickname",
        },
        {
            header: "Registration Number",
            accessorKey: "registrationNumber",
        },
        {
            header: "Class",
            accessorKey: "class",
            cell: ({ row }: { row: { getValue: (key: string) => string } }) => {
                const id = row.getValue("class");
                return <span>{getClassNameById(id)}</span>;
            },
        },
        {
            header: "Type",
            accessorKey: "type",
            cell: ({ row }: { row: { getValue: (key: string) => string } }) => {
                const id = row.getValue("type");
                return <span>{getTypeNameById(id)}</span>;
            },
        },

        {
            header: "Max Seats",
            accessorKey: "maxSeats",
        },
        {
            header: "Make",
            accessorKey: "make",
        },
        {
            header: "Model",
            accessorKey: "model",
        },
        {
            header: "Fuel Type",
            accessorKey: "fuelType",
        },
        {
            header: "VIN",
            accessorKey: "vin",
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
            cell: ({ row }: { row: { original: Vehicle } }) => {
                const vehicle = row.original;
                return (
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                            setViewVehicle(vehicle);
                            setViewSheetOpen(true);
                        }}
                        className="text-black cursor-pointer"
                    >
                        <SquarePen className="w-4 h-4 text-black" />
                        <span className="text-black">Edit</span>
                    </Button>
                );
            },
        },
    ];

    // Handle error state
    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
                <p className="text-red-500">Failed to load vehicles: {error.message}</p>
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

    const vehicles = (vehiclesData?.data || []) as Vehicle[];
    const meta = vehiclesData?.meta || { total: 0, totalPages: 0, page: 1, limit: 10 };

    return (
        <section className="vehicles-page">
            <article className="vehicles-container">
                <div className="vehicles-wrapper">
                    <section className="vehicles-sections">
                        <article className="vehicles-header flex items-center py-4 justify-between">
                            <div>
                                <h1 className="text-3xl font-bold tracking-tight">Vehicles <span className="text-md text-primary font-semibold">({meta.total})</span></h1>
                                <p className="text-muted-foreground">
                                    Manage your Vehicles database and track their activity.
                                </p>
                            </div>

                            <SharedDialog
                                open={formOpen}
                                onOpenChange={setFormOpen}
                                title="Add New Vehicle"
                                isSubmitting={addVehicleMutation.isPending}
                                submitLabel="Create Vehicle"
                                formId="add-vehicle-form"

                            >
                                <VehicleForm
                                    onSubmit={handleAddVehicle}
                                    formId="add-vehicle-form"
                                />
                            </SharedDialog>
                            <Button onClick={() => setFormOpen(true)}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Add Vehicle
                            </Button>


                            <SharedDialog
                                open={viewSheetOpen}
                                onOpenChange={setViewSheetOpen}
                                title="Edit Vehicle Details"
                                isSubmitting={editVehicleMutation.isPending}
                                submitLabel="Update Vehicle"
                                formId="edit-vehicle-form"

                            >   {viewVehicle && (
                                <VehicleForm
                                    defaultValues={viewVehicle as any}
                                    onSubmit={handleUpdateVehicle}
                                    readOnly={false}
                                    formId="edit-vehicle-form"
                                />
                            )}
                            </SharedDialog>

                        </article>

                        <article className="vehicles-filter py-2">
                            <StatusTabs
                                value={activeTab.toLowerCase()}
                                onValueChange={(value) => {
                                    const newTab = value === "active" ? "Active" : value === "inactive" ? "Inactive" : "All";
                                    setActiveTab(newTab);
                                    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page on filter change
                                }}
                                onSearch={(term) => debouncedSearch(term)}
                                searchPlaceholder="Search vehicles..."
                            />
                        </article>

                        <article className="vehicles-table py-2">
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
                                    data={vehicles}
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

export default VehiclesPage;    
