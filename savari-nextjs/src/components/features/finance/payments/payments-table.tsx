"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { Calendar, CreditCard, DollarSign, Eye, FileText, MoreHorizontal, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { DataTable } from "~/components/features/shared/data-table";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { DateDisplay } from "~/components/ui/date-display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "~/components/ui/dropdown-menu";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks";
import { usePayments } from "~/hooks/queries/use-payments";
import type { PaymentQueryParams } from "~/lib/types/payments";
import { cn } from "~/lib/utils";
import { formatMoney, fromCents } from "~/lib/utils/financial";

interface PaymentsTableProps {
    params?: Partial<PaymentQueryParams>;
    showTitle?: boolean;
    maxHeight?: string;
}

// Helper function to format currency with thousand separators
function formatCurrencyWithCommas(amount: number, currencySign: string): string {
    const formatted = formatMoney(amount);
    const parts = formatted.split('.');
    if (parts[0]) {
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!d))/g, ',');
    }
    return `${currencySign}${parts.join('.')}`;
}

// Payment method icons
const PAYMENT_METHOD_ICONS: Record<string, React.ReactNode> = {
    'Card': <CreditCard className="h-4 w-4" />,
    'Cash': <DollarSign className="h-4 w-4" />,
    'Bank Transfer': <TrendingUp className="h-4 w-4" />,
    'Bank Transfer (Manual)': <TrendingUp className="h-4 w-4" />,
    'Bank Transfer (Wonderful)': <TrendingUp className="h-4 w-4" />,
    'Cheque': <Calendar className="h-4 w-4" />,
};

// Payment status configuration
const PAYMENT_STATUS_CONFIG = {
    'succeeded': {
        label: 'Successful',
        variant: 'default' as const,
        className: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
    },
    'refund': {
        label: 'Refunded',
        variant: 'destructive' as const,
        className: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
    },
    'pending': {
        label: 'Pending',
        variant: 'secondary' as const,
        className: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
    },
    'failed': {
        label: 'Failed',
        variant: 'destructive' as const,
        className: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
    },
};

export function PaymentsTable({ params = {}, showTitle = true, maxHeight }: PaymentsTableProps) {
    const router = useRouter();
    const operatorTimeZone = useOperatorTimezone();
    const currencySign = useOperatorCurrencySign();

    const { data: paymentsData, isLoading, error } = usePayments({
        page: 1,
        limit: 50,
        ...params,
    });

    const columns: ColumnDef<any>[] = useMemo(() => [
        {
            accessorKey: "id",
            header: "Payment ID",
            cell: ({ row }) => (
                <div className="font-mono text-sm">
                    #{row.getValue("id")}
                </div>
            ),
        },
        {
            accessorKey: "invoiceNumber",
            header: "Related Invoice",
            cell: ({ row }) => {
                const invoiceNumber = row.getValue("invoiceNumber") as string | null;
                const invoiceId = row.original.invoiceId;

                return invoiceNumber ? (
                    <div className="flex items-center gap-2">
                        <Button
                            variant="link"
                            size="sm"
                            className="p-0 h-auto font-medium text-blue-600 hover:text-blue-700"
                            onClick={() => router.push(`/tms/finance/invoices/${invoiceId}`)}
                        >
                            <FileText className="h-3 w-3 mr-1" />
                            INV-{invoiceNumber}
                        </Button>
                    </div>
                ) : (
                    <span className="text-muted-foreground text-sm">No invoice</span>
                );
            },
        },
        {
            accessorKey: "amount",
            header: "Amount",
            cell: ({ row }) => {
                const amount = fromCents((row.getValue("amount") as number) || 0);
                const status = row.original.status;
                const isRefund = status === 'refund';

                return (
                    <div className={cn(
                        "font-medium",
                        isRefund ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"
                    )}>
                        {isRefund ? '-' : '+'}{formatCurrencyWithCommas(amount, currencySign)}
                    </div>
                );
            },
        },
        {
            accessorKey: "paymentType",
            header: "Method",
            cell: ({ row }) => {
                const method = row.getValue("paymentType") as string;
                const icon = PAYMENT_METHOD_ICONS[method] || <DollarSign className="h-4 w-4" />;

                return (
                    <div className="flex items-center gap-2">
                        <div className="text-muted-foreground">
                            {icon}
                        </div>
                        <span className="font-medium">{method}</span>
                    </div>
                );
            },
        },
        {
            accessorKey: "paymentDate",
            header: "Payment Date",
            cell: ({ row }) => {
                const date = row.getValue("paymentDate") as Date | null;
                return date ? (
                    <DateDisplay
                        date={date}
                        timeZone={operatorTimeZone}
                        format="dd/MM/yyyy HH:mm"
                    />
                ) : (
                    <span className="text-muted-foreground">-</span>
                );
            },
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => {
                const status = row.getValue("status") as string;
                const config = PAYMENT_STATUS_CONFIG[status as keyof typeof PAYMENT_STATUS_CONFIG] ||
                    PAYMENT_STATUS_CONFIG.succeeded;

                return (
                    <Badge
                        variant={config.variant}
                        className={config.className}
                    >
                        {config.label}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "notes",
            header: "Notes",
            cell: ({ row }) => {
                const notes = row.getValue("notes") as string | null;
                return notes ? (
                    <div className="max-w-[200px] truncate text-sm text-muted-foreground" title={notes}>
                        {notes}
                    </div>
                ) : (
                    <span className="text-muted-foreground">-</span>
                );
            },
        },
        {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => {
                const payment = row.original;

                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" className="h-8 w-8 p-0">
                                <span className="sr-only">Open menu</span>
                                <MoreHorizontal className="h-4 w-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            {payment.invoiceId && (
                                <DropdownMenuItem
                                    onClick={() => router.push(`/tms/finance/invoices/${payment.invoiceId}`)}
                                >
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Invoice
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
        },
    ], [router, operatorTimeZone, currencySign]);

    const paginatedPayments = paymentsData?.payments || [];
    const pagination = paymentsData?.pagination;

    // Create display data with skeleton items when loading
    const displayData = isLoading
        ? Array.from({ length: 5 }, (_, i) => ({
            id: `skeleton-${i}`,
            invoiceNumber: null,
            invoiceId: null,
            amount: 0,
            paymentType: 'Card',
            paymentDate: new Date(),
            status: 'succeeded',
            notes: null,
        }))
        : paginatedPayments;

    if (error) {
        return (
            <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
                <CardContent className="pt-6">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                        <span>Failed to load payments. Please try again.</span>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            {showTitle && (
                <CardHeader>
                    <CardTitle className="text-lg">Recent Payments</CardTitle>
                </CardHeader>
            )}
            <CardContent className={cn("p-0", showTitle && "pt-0")}>
                <div className={cn(
                    "w-full",
                    maxHeight && `max-h-[${maxHeight}] overflow-y-auto`
                )}>
                    {isLoading ? (
                        <div className="p-6 space-y-4">
                            {[1, 2, 3, 4, 5].map((i) => (
                                <div key={i} className="flex justify-between items-center">
                                    <div className="space-y-2">
                                        <Skeleton className="h-4 w-32" />
                                        <Skeleton className="h-3 w-24" />
                                    </div>
                                    <div className="space-y-2">
                                        <Skeleton className="h-4 w-20" />
                                        <Skeleton className="h-3 w-16" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <DataTable
                            columns={columns}
                            data={displayData}
                            pagination={pagination}
                            isLoading={isLoading}
                            onPageChange={(page) => {
                                // TODO: Handle page changes if needed
                                console.log('Page change:', page);
                            }}
                            onPageSizeChange={(pageSize) => {
                                // TODO: Handle page size changes if needed
                                console.log('Page size change:', pageSize);
                            }}
                        />
                    )}
                </div>
            </CardContent>
        </Card>
    );
} 