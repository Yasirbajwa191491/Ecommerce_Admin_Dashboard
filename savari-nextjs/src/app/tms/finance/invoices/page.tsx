"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, Ban, CheckCircle, Clock, Edit, MoreHorizontal, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { DateRange } from "react-day-picker";
import { InvoiceStats } from "~/components/features/finance/invoices/invoice-stats";
import { DataTable } from "~/components/features/shared/data-table";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { DateDisplay } from "~/components/ui/date-display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "~/components/ui/dropdown-menu";
import { Input } from "~/components/ui/input";
import { Separator } from "~/components/ui/separator";
import { Skeleton } from "~/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks";
import { useInvoices } from "~/hooks/queries/use-invoices";
import { cn } from "~/lib/utils";
import { formatMoney, fromCents } from "~/lib/utils/financial";
import { INVOICE_STATUS, type InvoiceStatus } from "~/types/entities/invoices";

const STATUS_TABS: (InvoiceStatus | "All")[] = [
    "All",
    INVOICE_STATUS.UNPAID,
    INVOICE_STATUS.PART_PAID,
    INVOICE_STATUS.OVERDUE,
    INVOICE_STATUS.DEPOSIT_OVERDUE,
    INVOICE_STATUS.PAID,
    INVOICE_STATUS.VOIDED,
];

const STATUS_CONFIG = {
    [INVOICE_STATUS.PAID]: {
        label: "Paid",
        variant: "default" as const,
        icon: CheckCircle,
        className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
    },
    [INVOICE_STATUS.UNPAID]: {
        label: "Awaiting Payment",
        variant: "secondary" as const,
        icon: Clock,
        className: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300"
    },
    [INVOICE_STATUS.PART_PAID]: {
        label: "Partially Paid",
        variant: "secondary" as const,
        icon: AlertTriangle,
        className: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300"
    },
    [INVOICE_STATUS.OVERDUE]: {
        label: "Overdue",
        variant: "destructive" as const,
        icon: AlertTriangle,
        className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
    },
    [INVOICE_STATUS.DEPOSIT_OVERDUE]: {
        label: "Deposit Overdue",
        variant: "destructive" as const,
        icon: AlertTriangle,
        className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
    },
    [INVOICE_STATUS.VOIDED]: {
        label: "Voided",
        variant: "destructive" as const,
        icon: Ban,
        className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300 border-red-300 dark:border-red-700"
    },
} as const;

function StatusBadge({ status, className }: { status: string; className?: string }) {
    const config = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG];

    if (!config) {
        return (
            <Badge variant="secondary" className={className}>
                {status}
            </Badge>
        );
    }

    const Icon = config.icon;

    return (
        <Badge variant={config.variant} className={cn(config.className, className)}>
            <Icon className="w-3 h-3 mr-1" />
            {config.label}
        </Badge>
    );
}

// Helper function to format currency with thousand separators
function formatCurrencyWithCommas(amount: number, currencySign: string): string {
    const formatted = formatMoney(amount);
    // Add thousand separators
    const parts = formatted.split('.');
    if (parts[0]) {
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
    return `${currencySign}${parts.join('.')}`;
}

function InvoicesPage() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<InvoiceStatus | "All">("All");
    const [searchTerm, setSearchTerm] = useState("");
    const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

    const operatorTimeZone = useOperatorTimezone();
    const currencySign = useOperatorCurrencySign();

    const [queryParams, setQueryParams] = useState({
        page: 1,
        limit: 15,
    });

    const { data: invoicesData, isLoading, error } = useInvoices({
        page: queryParams.page,
        limit: queryParams.limit,
        search: searchTerm,
        status: activeTab !== "All" ? activeTab : undefined,
        dateFrom: dateRange?.from,
        dateTo: dateRange?.to,
    });

    const handleStatusChange = useCallback((status: InvoiceStatus | "All") => {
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

    const handlePageSizeChange = useCallback((pageSize: number) => {
        setQueryParams((prev) => ({ ...prev, limit: pageSize, page: 1 }));
    }, []);

    const columns: ColumnDef<any>[] = useMemo(() => [
        {
            accessorKey: "invoiceNumber",
            header: "Invoice Number",
            cell: ({ row }) => (
                <div className="font-medium">
                    #{row.getValue("invoiceNumber")}
                </div>
            ),
        },
        {
            accessorKey: "customer",
            header: "Customer",
            cell: ({ row }) => {
                const customer = row.getValue("customer") as any;
                const business = (row.original as any)?.business;

                // Show business name if available, otherwise show customer name
                const displayName = business?.name || customer?.name || 'Unknown';
                const isBusinessCustomer = !!business?.name;

                return (
                    <div>
                        <div className="font-medium">{displayName}</div>
                        {isBusinessCustomer && customer?.name && (
                            <div className="text-xs text-muted-foreground">
                                Contact: {customer.name}
                            </div>
                        )}
                        {(business?.email || customer?.email) && (
                            <div className="text-sm text-muted-foreground">
                                {business?.email || customer?.email}
                            </div>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: "dueDate",
            header: "Due Date",
            cell: ({ row }) => {
                const date = row.getValue("dueDate") as Date;
                const isOverdue = date && new Date(date) < new Date();
                return date ? (
                    <div className={cn(
                        isOverdue && "text-red-600 dark:text-red-400 font-medium"
                    )}>
                        <DateDisplay
                            date={date}
                            timeZone={operatorTimeZone}
                            format="dd/MM/yyyy"
                        />
                    </div>
                ) : (
                    <span className="text-muted-foreground">-</span>
                );
            },
        },
        {
            accessorKey: "totalAmount",
            header: "Total Amount",
            cell: ({ row }) => {
                const amount = fromCents((row.getValue("totalAmount") as number) || 0);
                return (
                    <div className="font-medium">
                        {formatCurrencyWithCommas(amount, currencySign)}
                    </div>
                );
            },
        },
        {
            accessorKey: "paidAmount",
            header: "Paid Amount",
            cell: ({ row }) => {
                const amount = fromCents((row.getValue("paidAmount") as number) || 0);
                const isPaid = amount > 0;
                return (
                    <div className={cn(
                        "font-medium",
                        isPaid ? "text-green-600 dark:text-green-400" : "text-gray-500 dark:text-gray-400"
                    )}>
                        {formatCurrencyWithCommas(amount, currencySign)}
                    </div>
                );
            },
        },
        {
            accessorKey: "dueAmount",
            header: "Outstanding",
            cell: ({ row }) => {
                const amount = fromCents((row.getValue("dueAmount") as number) || 0);
                const isPaid = amount === 0;
                return (
                    <div className={cn(
                        "font-medium",
                        isPaid ? "text-green-600 dark:text-green-400" : "text-orange-600 dark:text-orange-400"
                    )}>
                        {formatCurrencyWithCommas(amount, currencySign)}
                    </div>
                );
            },
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => {
                const status = row.getValue("status") as string;
                return <StatusBadge status={status} />;
            },
        },
        {
            id: "actions",
            header: "",
            cell: ({ row }) => {
                const invoice = row.original;
                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem
                                onClick={() => router.push(`/tms/finance/invoices/${invoice.id}`)}
                            >
                                <Edit className="mr-2 h-4 w-4" />
                                Edit Invoice
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
        },
    ], [currencySign, operatorTimeZone, router]);

    const paginatedInvoices = invoicesData?.invoices || [];
    const totalCount = invoicesData?.pagination?.total || 0;

    const displayData = isLoading
        ? Array.from({ length: queryParams.limit }, (_, i) => ({
            id: `loading-${i}`,
            invoiceNumber: `LOADING-${i}`,
            customer: { name: 'Loading...', email: 'loading@example.com' },
            invoiceDate: new Date(),
            dueDate: new Date(),
            totalAmount: 0,
            dueAmount: 0,
            status: 'Unpaid',
        }))
        : paginatedInvoices;

    if (error) {
        return (
            <div className="container mx-auto py-8">
                <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
                    <CardContent className="pt-6">
                        <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                            <AlertTriangle className="h-4 w-4" />
                            <span>Failed to load invoices. Please try again.</span>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="container mx-auto py-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Invoices</h1>
                    <p className="text-muted-foreground">
                        Manage and track your invoice payments
                    </p>
                </div>
            </div>

            {/* Statistics */}
            <InvoiceStats />

            {/* Filters Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Filters & Search</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Search */}
                    <div className="flex items-center gap-4">
                        <div className="relative flex-1 max-w-sm">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search invoices..."
                                value={searchTerm}
                                onChange={(e) => handleSearch(e.target.value)}
                                className="pl-9"
                            />
                        </div>
                    </div>

                    <Separator />

                    {/* Status Tabs */}
                    <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">Filter by Status</h4>
                        <Tabs
                            value={activeTab}
                            onValueChange={(value) => handleStatusChange(value as InvoiceStatus | "All")}
                            className="w-full"
                        >
                            <TabsList className="grid w-full grid-cols-7 h-auto">
                                {STATUS_TABS.map((status) => (
                                    <TabsTrigger
                                        key={status}
                                        value={status}
                                        className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground px-3 py-2 text-xs"
                                    >
                                        {status === "All" ? "All Invoices" : status}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>
                    </div>
                </CardContent>
            </Card>

            {/* Table */}
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">
                            {activeTab === "All" ? "All Invoices" : `${activeTab} Invoices`}
                        </CardTitle>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            {isLoading ? (
                                <Skeleton className="h-4 w-24" />
                            ) : (
                                <span>{totalCount} total invoices</span>
                            )}
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <DataTable
                        columns={columns}
                        data={displayData}
                        serverPagination={{
                            pageIndex: queryParams.page,
                            pageSize: queryParams.limit,
                            pageCount: invoicesData?.pagination?.totalPages || 1,
                            total: totalCount,
                            onPageChange: handlePageChange,
                            onPageSizeChange: handlePageSizeChange,
                        }}
                    />
                </CardContent>
            </Card>
        </div>
    );
}

export default InvoicesPage;
