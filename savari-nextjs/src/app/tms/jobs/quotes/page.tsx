"use client";

import { PlusCircle, SquarePen } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { BasicQuoteStats } from "~/components/features/jobs/quotes/basic-quote-stats";
import { QuoteFilters } from "~/components/features/jobs/shared/Filters";
import { DataTable } from "~/components/features/shared/data-table";
import { Button } from "~/components/ui/button";

import { DateDisplay } from "~/components/ui/date-display";
import { Skeleton } from "~/components/ui/skeleton";
import { generateQuoteSkeletonData } from "~/constants/Data";
import { STATUS_STYLES } from "~/constants/jobs";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks";
import { useActiveOperator } from "~/hooks/queries/use-auth";
import {
    useConvertQuoteToBooking,
    useQuotes,
    type JobStatus,
} from "~/hooks/queries/use-jobs";

function QuotesPage() {
    const closeRef = useRef<HTMLButtonElement>(null);
    const operatorTimeZone = useOperatorTimezone();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<JobStatus>("New");
    const [searchTerm, setSearchTerm] = useState("");

    const [jobDate, setJobDate] = useState<number | undefined>();

    const [queryParams, setQueryParams] = useState({
        page: 1,
        limit: 10,
    });

    const currencySign = useOperatorCurrencySign();

    const quotesQuery = useQuotes({
        ...queryParams,
        quoteStatus: activeTab,
        search: searchTerm,
        jobDate,
    });

    const activeOperator = useActiveOperator();

    // Currency symbol mapping
    const currencySymbols: Record<string, string> = {
        'GBP': '£',
        'EUR': '€',
        'USD': '$',
        'AED': 'د.إ',
        'AUD': 'A$',
        'CAD': 'C$',
        'CHF': 'CHF',
        'CNY': '¥',
        'JPY': '¥',
        'SGD': 'S$',
        'gbp': '£',
        'eur': '€',
        'usd': '$',
        'aed': 'د.إ',
        'aud': 'A$',
        'cad': 'C$',
        'chf': 'CHF',
        'cny': '¥',
        'jpy': '¥',
        'sgd': 'S$'
    };

    const currencySymbol = currencySymbols[activeOperator?.currency || 'GBP'] || '£';

    const quotes = quotesQuery.data?.jobs || [];
    const pagination = quotesQuery.data?.meta || {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
    };

    const displayData = quotesQuery.isLoading
        ? generateQuoteSkeletonData()
        : quotes;

    const counts = {
        New: quotesQuery.data?.meta?.counts?.New || 0,
        Open: quotesQuery.data?.meta?.counts?.Open || 0,
        Declined: quotesQuery.data?.meta?.counts?.Declined || 0,
    };

    const convertToBookingMutation = useConvertQuoteToBooking();

    const handleConvertToBooking = useCallback(
        (quoteId: string) => {
            convertToBookingMutation.mutate(quoteId, {
                onSuccess: () => {
                    quotesQuery.refetch();
                    router.push("/tms/jobs/bookings");
                },
            });
        },
        [convertToBookingMutation, quotesQuery, router],
    );
    // Event handlers
    const handleStatusChange = useCallback((status: JobStatus) => {
        setActiveTab(status);
        setQueryParams((prev) => ({ ...prev, page: 1 }));
    }, []);

    const handleSearch = useCallback((term: string) => {
        setSearchTerm(term);
        setQueryParams((prev) => ({ ...prev, page: 1 }));
    }, []);

    const handlePageChange = useCallback((page: number) => {
        setQueryParams((prev) => ({ ...prev, page }));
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
                    if (quotesQuery.isLoading) return <Skeleton className="h-6 w-48" />;
                    const customer = row.getValue("customer");
                    return customer
                        ? `${customer.firstName} ${customer.lastName || ""}`.trim()
                        : "-";
                },
            },
            {
                header: "Quote Number",
                accessorKey: "prefix",
                cell: ({ row }: any) =>
                    quotesQuery.isLoading ? (
                        <Skeleton className="h-6 w-32" />
                    ) : (
                        <span className="font-medium">{row.getValue("prefix")}</span>
                    ),
            },
            {
                header: "Amount",
                accessorKey: "totalPrice",
                cell: ({ row }: any) =>
                    quotesQuery.isLoading ? (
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
                    quotesQuery.isLoading ? (
                        <Skeleton className="h-6 w-40" />
                    ) : (
                        <DateDisplay
                            date={row.getValue("jobDate")}
                            operatorTimeZone={operatorTimeZone}
                            formatString="MMM d, yyyy HH:mm"
                        />
                    ),
            },
            {
                header: "Status",
                accessorKey: "quoteStatus",
                cell: ({ row }: any) => {
                    if (quotesQuery.isLoading) return <Skeleton className="h-6 w-16" />;
                    const status = row.getValue("quoteStatus");
                    const style = STATUS_STYLES[status] || "bg-gray-100 text-gray-800";
                    return (
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${style}`}>
                            {status}
                        </span>
                    );
                },
            },
            // {
            //     header: "Action",
            //     id: "actions",
            //     cell: ({ row }: any) => {
            //         if (quotesQuery.isLoading) return <Skeleton className="h-9 w-20" />;
            //         return (
            //             <Button
            //                 variant="outline"
            //                 size="sm"
            //                 onClick={() => {
            //                     router.push(`/tms/jobs/quotes/${row.original.id}`);
            //                 }}
            //                 className="cursor-pointer text-black"
            //             >
            //                 <SquarePen className="h-4 w-4 text-black" />
            //                 <span className="text-black">Edit</span>
            //             </Button>
            //         );
            //     },
            // },

            {
                header: "Action",
                id: "actions",
                cell: ({ row }: any) => {
                    if (quotesQuery.isLoading) return <Skeleton className="h-9 w-20" />;
                    return (
                        <div className="flex items-center space-x-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    router.push(`/tms/jobs/quotes/${row.original.id}`);
                                }}
                                className="cursor-pointer text-black"
                            >
                                <SquarePen className="h-4 w-4 text-black" />
                                <span className="text-black">Edit</span>
                            </Button>
                        </div>
                    );
                },
            },
        ],
        [
            quotesQuery.isLoading,
            router,
            handleConvertToBooking,
            convertToBookingMutation.isPending,
        ],
    );

    // Error handling
    if (quotesQuery.isError) {
        return (
            <div className="flex h-64 items-center justify-center">
                <div className="text-center">
                    <p className="mb-2 text-red-600">Failed to load quotes</p>
                    <p className="text-sm text-gray-500">{quotesQuery.error?.message}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Quotes</h1>
                    <p className="text-muted-foreground">
                        Manage your quotes and track their status through the workflow.
                    </p>
                </div>
                <Button onClick={() => router.push("/tms/jobs/quotes/create")}>
                    <PlusCircle className="mr-2 h-4 w-4 cursor-pointer" />
                    Create Quote
                </Button>
            </div>

            {/* Basic Quote Statistics */}
            <BasicQuoteStats />

            <div className="space-y-3">
                <QuoteFilters
                    searchTerm={searchTerm}
                    onSearchChange={handleSearch}
                    jobDate={jobDate}
                    onJobDateChange={handleJobDateChange}
                    placeholder="Search by quote number, customer name, or email..."
                />

                {/* Compact Status Tabs */}
                <div className="flex justify-end">
                <div className="inline-flex bg-gray-100 rounded-lg p-1 gap-1">
                    <div
                        onClick={() => handleStatusChange("New")}
                        className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all cursor-pointer ${
                            activeTab === "New"
                                ? "bg-white shadow-sm border border-blue-200 text-blue-700"
                                : "text-gray-600 hover:text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                        <span className={`text-lg font-semibold ${
                            activeTab === "New" ? "text-blue-600" : "text-gray-700"
                        }`}>
                            {counts.New}
                        </span>
                        <span className="text-sm font-medium">New</span>
                    </div>

                    <div
                        onClick={() => handleStatusChange("Open")}
                        className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all cursor-pointer ${
                            activeTab === "Open"
                                ? "bg-white shadow-sm border border-yellow-200 text-yellow-700"
                                : "text-gray-600 hover:text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                        <span className={`text-lg font-semibold ${
                            activeTab === "Open" ? "text-yellow-600" : "text-gray-700"
                        }`}>
                            {counts.Open}
                        </span>
                        <span className="text-sm font-medium">Open</span>
                    </div>

                    <div
                        onClick={() => handleStatusChange("Declined")}
                        className={`flex items-center gap-2 px-4 py-2 rounded-md transition-all cursor-pointer ${
                            activeTab === "Declined"
                                ? "bg-white shadow-sm border border-red-200 text-red-700"
                                : "text-gray-600 hover:text-gray-800 hover:bg-gray-50"
                        }`}
                    >
                        <span className={`text-lg font-semibold ${
                            activeTab === "Declined" ? "text-red-600" : "text-gray-700"
                        }`}>
                            {counts.Declined}
                        </span>
                        <span className="text-sm font-medium">Declined</span>
                    </div>
                </div>
            </div>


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
        </div>
    );
}

export default QuotesPage;
