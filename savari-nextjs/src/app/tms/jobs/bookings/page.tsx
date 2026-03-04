"use client";

import { PlusCircle, SquarePen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { QuoteFilters } from "~/components/features/jobs/shared/Filters";
import { DataTable } from "~/components/features/shared/data-table";
import { Button } from "~/components/ui/button";
import { DateDisplay } from "~/components/ui/date-display";
import { Skeleton } from "~/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { generateQuoteSkeletonData } from "~/constants/Data";
import { STATUS_STYLES } from "~/constants/jobs";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks";
import { useBookings } from "~/hooks/queries/use-jobs";
import type { BookingStatus } from "~/types/entities/jobs";



function BookingsPage() {
    const closeRef = useRef<HTMLButtonElement>(null);
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<BookingStatus>("New");
    const [searchTerm, setSearchTerm] = useState("");

    const [jobDate, setJobDate] = useState<number | undefined>();

    const currencySign = useOperatorCurrencySign();
    const timeZone = useOperatorTimezone()

    const [queryParams, setQueryParams] = useState({
        page: 1,
        limit: 10,
    });

    const bookingsQuery = useBookings({
        ...queryParams,
        bookingStatus: activeTab,
        search: searchTerm,
        jobDate,
    });

    const bookings = bookingsQuery.data?.jobs || [];
    const pagination = bookingsQuery.data?.meta || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
    };

    const displayData = bookingsQuery.isLoading ? generateQuoteSkeletonData() : bookings;

    const counts = {
        New: bookingsQuery.data?.meta?.counts?.New || 0,
        Provisional: bookingsQuery.data?.meta?.counts?.Provisional || 0,
        Confirmed: bookingsQuery.data?.meta?.counts?.Confirmed || 0,
        Cancelled: bookingsQuery.data?.meta?.counts?.Cancelled || 0,
    };

    // Event handlers
    const handleStatusChange = useCallback((status: BookingStatus) => {
        setActiveTab(status);
        setQueryParams(prev => ({ ...prev, page: 1 }));
    }, []);

    const handleSearch = useCallback((term: string) => {
        setSearchTerm(term);
        setQueryParams((prev) => ({ ...prev, page: 1 }));
    }, []);

    const handlePageChange = useCallback((page: number) => {
        setQueryParams(prev => ({ ...prev, page }));
    }, []);

    const handleJobDateChange = useCallback((date: Date | null) => {
        const utcTimestamp = date ? Date.UTC(
            date.getFullYear(),
            date.getMonth(),
            date.getDate(),
            date.getHours(),
            date.getMinutes(),
            date.getSeconds(),
            date.getMilliseconds()
        ) : undefined;

        setJobDate(utcTimestamp);
        setQueryParams((prev) => ({ ...prev, page: 1 }));
    }, []);

    const handlePageSizeChange = useCallback((newSize: number) => {
        setQueryParams({ page: 1, limit: newSize });
    }, []);

    const columns = useMemo(
        () => [
            {
                header: "Customer Name",
                accessorKey: "customer",
                cell: ({ row }: any) => {
                    if (bookingsQuery.isLoading) return <Skeleton className="h-6 w-48" />;
                    const customer = row.getValue("customer");
                    return customer ? `${customer.firstName} ${customer.lastName || ''}`.trim() : "-";
                },
            },
            {
                header: "Booking Number",
                accessorKey: "prefix",
                cell: ({ row }: any) =>
                    bookingsQuery.isLoading ? (
                        <Skeleton className="h-6 w-32" />
                    ) : (
                        <span className="font-medium">{row.getValue("prefix")}</span>
                    ),
            },
            {
                header: "Amount",
                accessorKey: "totalPrice",
                cell: ({ row }: any) =>
                    bookingsQuery.isLoading ? (
                        <Skeleton className="h-6 w-24" />
                    ) : (
                        <span className="font-medium">
                            {row.getValue("totalPrice") !== undefined && row.getValue("totalPrice") !== null
                                ? `${currencySign}${Number(row.getValue("totalPrice")).toFixed(2)}`
                                : '-'}
                        </span>
                    ),
            },


            // {
            //     header: "Date/Time",
            //     accessorKey: "createdAt",
            //     cell: ({ row }: any) =>
            //         quotesQuery.isLoading ? (
            //             <Skeleton className="h-6 w-40" />
            //         ) : (
            //             format(new Date(row.getValue("createdAt")), "MM/dd/yyyy, HH:mm")
            //         ),
            // },

            {
                header: "Date/Time",
                accessorKey: "jobDate",
                cell: ({ row }: any) =>
                    bookingsQuery.isLoading ? (
                        <Skeleton className="h-6 w-40" />
                    ) : (
                        <DateDisplay
                            date={row.getValue("jobDate")}
                            operatorTimeZone={timeZone}
                            formatString="MMM d, yyyy HH:mm"
                        />
                    ),
            },
            {
                header: "Status",
                accessorKey: "bookingStatus",
                cell: ({ row }: any) => {
                    if (bookingsQuery.isLoading) return <Skeleton className="h-6 w-16" />;


                    const status = row.getValue("bookingStatus");
                    const style = STATUS_STYLES[status] || "bg-gray-100 text-gray-800";

                    return (
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${style}`}>
                            {status}
                        </span>
                    );
                },
            },
            {
                header: "Action",
                id: "actions",
                cell: ({ row }: any) => {
                    if (bookingsQuery.isLoading) return <Skeleton className="h-9 w-20" />;
                    return (
                        <div className="flex items-center space-x-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    router.push(`/tms/jobs/bookings/${row.original.id}`);
                                }}
                                className="cursor-pointer text-black"
                            >
                                <SquarePen className="h-4 w-4 text-black" />
                                <span className="text-black">Edit</span>
                            </Button>

                            {/* <Popover>
                                <PopoverTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 cursor-pointer">
                                        <MoreVertical className="h-4 w-4" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-48 p-2">
                                    <button
                                        className="flex w-full items-center px-2 py-1.5 text-sm hover:bg-gray-100 rounded"
                                        onClick={() => {
                                            router.push(`/tms/jobs/bookings/${row.original.id}`);
                                        }}
                                    >
                                        <SquarePen className="mr-2 h-4 w-4" />
                                        View Details
                                    </button>
                                </PopoverContent>
                            </Popover> */}
                        </div>
                    );
                },
            },
        ],
        [bookingsQuery.isLoading, router]
    );

    if (bookingsQuery.isError) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="text-center">
                    <p className="text-red-600 mb-2">Failed to load bookings</p>
                    <p className="text-gray-500 text-sm">{bookingsQuery.error?.message}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Bookings</h1>
                    <p className="text-muted-foreground">
                        Manage your bookings and track their status through the workflow.
                    </p>
                </div>
                <Button onClick={() => router.push("/tms/jobs/quotes/create")}>
                    <PlusCircle className="mr-2 h-4 w-4 cursor-pointer" />
                    Create Booking
                </Button>
            </div>

            <QuoteFilters
                searchTerm={searchTerm}
                onSearchChange={handleSearch}
                jobDate={jobDate}
                onJobDateChange={handleJobDateChange}
                placeholder="Search by booking number, customer name, or email..."
            />

            <article className="flex w-full justify-end">
                <Tabs
                    value={activeTab}
                    onValueChange={(value) => handleStatusChange(value as BookingStatus)}
                    className="w-auto"
                >
                    <TabsList>
                        <TabsTrigger value="New">New ({counts.New})</TabsTrigger>
                        <TabsTrigger value="Provisional">Provisional ({counts.Provisional})</TabsTrigger>
                        <TabsTrigger value="Confirmed">Confirmed ({counts.Confirmed})</TabsTrigger>
                        <TabsTrigger value="Cancelled">Cancelled ({counts.Cancelled})</TabsTrigger>
                    </TabsList>
                </Tabs>
            </article>

            <DataTable
                columns={columns}
                data={displayData}
                serverPagination={{
                    pageIndex: pagination.page,
                    pageSize: pagination.limit || queryParams.limit,
                    pageCount: pagination.totalPages,
                    total: pagination.total,
                    onPageChange: handlePageChange,
                    onPageSizeChange: handlePageSizeChange,
                }}
            />
        </div>
    );
}

export default BookingsPage;