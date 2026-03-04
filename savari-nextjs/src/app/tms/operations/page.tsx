"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import JobMovementTable from "~/components/features/shared/JobMovementTable";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Checkbox } from "~/components/ui/checkbox";
import { DateTimePicker } from "~/components/ui/date-time-picker";
import { Input } from "~/components/ui/input";
import { useOperatorTimezone } from "~/hooks/queries/use-auth";
import { useJobMovementsSummary } from "~/hooks/queries/use-operations";
import type { JobMovementsSummary } from "~/types/entities/operations";
import type { Job } from "~/types/job";

// Type adapter to convert JobMovementsSummary to Job format for JobMovementTable
function convertToJobFormat(jobMovementsSummary: JobMovementsSummary[]): Job[] {
    return jobMovementsSummary.map(summary => ({
        jobId: summary.jobId,
        id: summary.id,
        customer: summary.customer,
        customerId: summary.customerId,
        customerReference: summary.customerReference,
        customerBusiness: summary.customerBusiness,
        bookingStatus: summary.bookingStatus,
        invoiceStatus: summary.invoiceStatus,
        journeys: summary.journeys.map(journey => ({
            id: journey.id,
            isReturn: journey.isReturn,
            pickup: journey.pickup ? {
                id: journey.pickup.id?.toString(),
                feedName: "", // Required by Job type but not used in operations
                icon: "", // Required by Job type but not used in operations
                name: journey.pickup.name || "",
                firstLineAddress: journey.pickup.firstLine || "",
                secondLineAddress: journey.pickup.secondLine || "",
                county: journey.pickup.county || "",
                postCode: journey.pickup.postCode || "",
                latitude: journey.pickup.latitude?.toString() || "0",
                longitude: journey.pickup.longitude?.toString() || "0",
                arrivalDate: journey.pickup.arrivalDate || null,
                departureDate: journey.pickup.departureDate || null,
                country: journey.pickup.country || "",
                passengers: journey.pickup.passengers || 0,
            } : undefined,
            destination: journey.destination ? {
                id: journey.destination.id?.toString(),
                feedName: "",
                icon: "",
                name: journey.destination.name || "",
                firstLineAddress: journey.destination.firstLine || "",
                secondLineAddress: journey.destination.secondLine || "",
                county: journey.destination.county || "",
                postCode: journey.destination.postCode || "",
                latitude: journey.destination.latitude?.toString() || "0",
                longitude: journey.destination.longitude?.toString() || "0",
                arrivalDate: journey.destination.arrivalDate || null,
                departureDate: journey.destination.departureDate || null,
                country: journey.destination.country || "",
                passengers: journey.destination.passengers || 0,
            } : undefined,
            returnPickup: journey.returnPickup ? {
                id: journey.returnPickup.id?.toString(),
                feedName: "",
                icon: "",
                name: journey.returnPickup.name || "",
                firstLineAddress: journey.returnPickup.firstLine || "",
                secondLineAddress: journey.returnPickup.secondLine || "",
                county: journey.returnPickup.county || "",
                postCode: journey.returnPickup.postCode || "",
                latitude: journey.returnPickup.latitude?.toString() || "0",
                longitude: journey.returnPickup.longitude?.toString() || "0",
                arrivalDate: journey.returnPickup.arrivalDate || null,
                departureDate: journey.returnPickup.departureDate || null,
                country: journey.returnPickup.country || "",
                passengers: journey.returnPickup.passengers || 0,
            } : undefined,
            viaPickups: journey.viaPickups?.map(via => ({
                id: via.id?.toString(),
                feedName: "",
                icon: "",
                name: via.name || "",
                firstLineAddress: via.firstLine || "",
                secondLineAddress: via.secondLine || "",
                county: via.county || "",
                postCode: via.postCode || "",
                latitude: via.latitude?.toString() || "0",
                longitude: via.longitude?.toString() || "0",
                arrivalDate: via.arrivalDate || null,
                departureDate: via.departureDate || null,
                country: via.country || "",
                passengers: via.passengers || 0,
            })) || [],
            viaDropOffs: journey.viaDropOffs?.map(via => ({
                id: via.id?.toString(),
                feedName: "",
                icon: "",
                name: via.name || "",
                firstLineAddress: via.firstLine || "",
                secondLineAddress: via.secondLine || "",
                county: via.county || "",
                postCode: via.postCode || "",
                latitude: via.latitude?.toString() || "0",
                longitude: via.longitude?.toString() || "0",
                arrivalDate: via.arrivalDate || null,
                departureDate: via.departureDate || null,
                country: via.country || "",
                passengers: via.passengers || 0,
            })) || [],
            movements: journey.movements.map(movement => ({
                id: movement.id,
                dateTime: movement.dateTime,
                pickup: movement.pickup,
                destination: movement.destination,
                driver: movement.driver,
                vehicle: movement.vehicle,
                pass: movement.pass,
                status: movement.status as any, // Cast to satisfy type requirements
            })),
            vehicleClass: "", // Not used in operations context
            luggageTypes: [], // Not used in operations context
            notes: journey.notes,
        }))
    }));
}

const columns = [
    { label: "Job ID", key: "jobId", className: "w-[85px]" },
    { label: "Status", key: "status", className: "w-[95px]" },
    { label: "", key: "select", className: "w-[36px] text-center", isCheckbox: true },
    { label: "Time", key: "time", className: "w-[85px]" },
    { label: "Route", key: "route", className: "min-w-[280px] max-w-[320px]" },
    { label: "Type", key: "journeyType", className: "w-[55px]" },
    { label: "Pax", key: "pax", className: "w-[50px]" },
    { label: "Driver", key: "driver", className: "w-[70px]" },
    { label: "Vehicle", key: "vehicle", className: "w-[70px]" },
    { label: "Movement", key: "movement", className: "w-[90px]" },
    { label: "", key: "action", className: "w-[45px]" },
];

export default function OperationsPage() {
    const [selectedMovements, setSelectedMovements] = useState<number[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    // Set default date to today to see current jobs
    const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
    const [selectedStatuses, setSelectedStatuses] = useState<Set<string>>(new Set(["Confirmed", "New", "Provisional"]));
    const operatorTimeZone = useOperatorTimezone();
    const [page, setPage] = useState(1);
    const [limit, setLimit] = useState(25); // Increased default for better density

    const statusesArray = Array.from(selectedStatuses) as ("Confirmed" | "New" | "Provisional" | "Cancelled")[];

    console.log("before useJobMovementsSummary selected date is ", selectedDate)
    const {
        data: response,
        isLoading,
        isError,
        error,
    } = useJobMovementsSummary({ page, limit, search: searchQuery, selectedDate, statuses: statusesArray });
    console.log("after useJobMovementsSummary selected date is ", selectedDate)

    const jobs = response?.data || [];
    const meta = response?.meta;

    // Convert JobMovementsSummary[] to Job[] format for JobMovementTable compatibility
    const convertedJobs = convertToJobFormat(jobs);

    const isInteractionDisabled = selectedStatuses.has("New") || selectedStatuses.has("Cancelled");

    const handleStatusChange = (status: string, checked: boolean) => {
        const newStatuses = new Set(selectedStatuses);
        if (checked) {
            newStatuses.add(status);
        } else {
            newStatuses.delete(status);
        }

        if (newStatuses.size === 0) {
            newStatuses.add("Confirmed");
        }

        setSelectedStatuses(newStatuses);
        setPage(1);
        setSelectedMovements([]);
    };

    const goToPreviousDay = () => {
        if (selectedDate) {
            const previousDay = new Date(selectedDate);
            previousDay.setDate(previousDay.getDate() - 1);
            setSelectedDate(previousDay);
            setPage(1);
            setSelectedMovements([]);
        }
    };

    const goToNextDay = () => {
        if (selectedDate) {
            const nextDay = new Date(selectedDate);
            nextDay.setDate(nextDay.getDate() + 1);
            setSelectedDate(nextDay);
            setPage(1);
            setSelectedMovements([]);
        }
    };

    const goToToday = () => {
        setSelectedDate(new Date());
        setPage(1);
        setSelectedMovements([]);
    };

    const getStatusCounts = () => {
        const counts = { Confirmed: 0, New: 0, Provisional: 0, Cancelled: 0 };
        // This would ideally come from the API, but for now we'll show selected count
        return counts;
    };

    if (isError) {
        return (
            <div className="p-6">
                <Card className="border-destructive">
                    <CardContent className="p-6">
                        <div className="text-destructive">Error: {(error as Error).message}</div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-4 bg-gray-50/50 min-h-screen">
            {/* Modern Header */}
            <div className="bg-white rounded-lg shadow-sm border p-6">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    {/* Search and Filters */}
                    <div className="flex flex-col sm:flex-row gap-4 flex-1">
                        <div className="flex-1 max-w-md">
                            <Input
                                type="text"
                                placeholder="Search by Customer, Driver, or Job ID..."
                                value={searchQuery}
                                onChange={(e) => {
                                    setSearchQuery(e.target.value);
                                    setPage(1);
                                    setSelectedMovements([]);
                                }}
                                className="h-10"
                            />
                        </div>
                    </div>

                    {/* Date Navigation */}
                    <div className="flex items-center gap-2 bg-gray-50 rounded-lg p-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={goToPreviousDay}
                            disabled={!selectedDate}
                            className="h-8 w-8 p-0"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>

                        <div className="flex items-center gap-2">
                            <DateTimePicker
                                value={selectedDate ?? null}
                                onChange={(date) => {
                                    setSelectedDate(date || undefined);
                                    setPage(1);
                                    setSelectedMovements([]);
                                }}
                                operatorTimeZone={operatorTimeZone}
                                mode="date"
                            />
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={goToToday}
                                className="h-8 px-3 text-xs"
                            >
                                Today
                            </Button>
                        </div>

                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={goToNextDay}
                            disabled={!selectedDate}
                            className="h-8 w-8 p-0"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                {/* Modern Status Filters */}
                <div className="mt-6 pt-4 border-t">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-medium text-gray-700">Status:</span>
                        {["Confirmed", "New", "Provisional", "Cancelled"].map((statusOption) => {
                            const isSelected = selectedStatuses.has(statusOption);
                            const colorMap = {
                                Confirmed: "bg-green-100 text-green-800 border-green-200",
                                New: "bg-blue-100 text-blue-800 border-blue-200",
                                Provisional: "bg-yellow-100 text-yellow-800 border-yellow-200",
                                Cancelled: "bg-red-100 text-red-800 border-red-200"
                            };

                            return (
                                <label
                                    key={statusOption}
                                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer transition-all hover:scale-105 ${isSelected
                                        ? colorMap[statusOption as keyof typeof colorMap] + " shadow-sm"
                                        : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        }`}
                                >
                                    <Checkbox
                                        id={statusOption}
                                        checked={isSelected}
                                        onCheckedChange={(checked) => handleStatusChange(statusOption, !!checked)}
                                        className="data-[state=checked]:bg-current data-[state=checked]:border-current"
                                    />
                                    <span className="text-xs font-medium">{statusOption}</span>
                                </label>
                            );
                        })}

                        <div className="ml-auto text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                            {statusesArray.length} filter{statusesArray.length !== 1 ? 's' : ''} • {meta?.total || 0} Jobs
                        </div>
                    </div>
                </div>
            </div>

            {/* Modern Table Container */}
            <Card className="shadow-sm border-0 bg-white">
                <CardContent className="p-0">
                    <JobMovementTable
                        jobs={convertedJobs}
                        selectedMovements={selectedMovements}
                        setSelectedMovements={setSelectedMovements}
                        isInteractionDisabled={isInteractionDisabled}
                        columns={columns}
                        isLoading={isLoading}
                        searchQuery={searchQuery}
                        selectedDate={selectedDate}
                        page={page}
                        setPage={setPage}
                        limit={limit}
                        setLimit={setLimit}
                        total={meta?.total}
                    />
                </CardContent>
            </Card>
        </div>
    );
}