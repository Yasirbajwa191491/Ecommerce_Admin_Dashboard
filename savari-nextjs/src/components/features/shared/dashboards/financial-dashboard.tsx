"use client";

import { AlertTriangle, Clock, CreditCard, DollarSign, FileText, Receipt, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { CustomAreaChart, CustomBarChart, CustomLineChart, CustomPieChart, StatCard } from "~/components/ui/charts";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrency, useOperatorTimezone } from "~/hooks/queries/use-auth";
import {
    useInvoices,
    usePaidInvoices,
    usePartPaidInvoices,
    useUnpaidInvoices
} from "~/hooks/queries/use-invoices";
import { formatCurrency } from "~/lib/utils/currency";
import { toOperatorDisplay } from "~/lib/utils/dateTimeTZ";

interface FinancialMetrics {
    totalInvoices: number;
    totalRevenue: number;
    paidAmount: number;
    unpaidAmount: number;
    partPaidAmount: number;
    overdueAmount: number;
    avgInvoiceValue: number;
    collectionRate: number;
    monthlyRevenue: number;
    outstandingInvoices: number;
}

interface ChartData {
    revenueOverTime: Array<{ period: string; revenue: number; invoices: number }>;
    invoiceStatusBreakdown: Array<{ status: string; count: number; amount: number }>;
    monthlyCollections: Array<{ month: string; collected: number; outstanding: number }>;
    paymentTrends: Array<{ month: string; paid: number; unpaid: number; partPaid: number }>;
}

function safeParseAmount(value: any): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
        const parsed = parseFloat(value);
        return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
}

function calculateFinancialMetrics(
    allInvoices: any[],
    paidInvoices: any[],
    unpaidInvoices: any[],
    partPaidInvoices: any[]
): FinancialMetrics {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Calculate total amounts using safe parsing
    const totalRevenue = allInvoices.reduce((sum, invoice) => {
        return sum + safeParseAmount(invoice.totalAmount);
    }, 0);

    const paidAmount = paidInvoices.reduce((sum, invoice) => {
        return sum + safeParseAmount(invoice.totalAmount);
    }, 0);

    const unpaidAmount = unpaidInvoices.reduce((sum, invoice) => {
        return sum + safeParseAmount(invoice.totalAmount);
    }, 0);

    const partPaidAmount = partPaidInvoices.reduce((sum, invoice) => {
        return sum + safeParseAmount(invoice.totalAmount);
    }, 0);

    // Calculate overdue amount (unpaid invoices past due date)
    const overdueAmount = unpaidInvoices.reduce((sum, invoice) => {
        if (invoice.dueDate) {
            const dueDate = new Date(invoice.dueDate);
            if (dueDate < now) {
                return sum + safeParseAmount(invoice.totalAmount);
            }
        }
        return sum;
    }, 0);

    // Monthly revenue (current month)
    const monthlyRevenue = allInvoices
        .filter(invoice => {
            if (!invoice.createdAt) return false;
            // Handle both Date objects and string dates
            const invoiceDate = invoice.createdAt instanceof Date ?
                invoice.createdAt :
                new Date(invoice.createdAt);
            return invoiceDate.getMonth() === currentMonth && invoiceDate.getFullYear() === currentYear;
        })
        .reduce((sum, invoice) => {
            return sum + safeParseAmount(invoice.totalAmount);
        }, 0);

    const avgInvoiceValue = allInvoices.length > 0 ? totalRevenue / allInvoices.length : 0;
    const collectionRate = totalRevenue > 0 ? (paidAmount / totalRevenue) * 100 : 0;

    return {
        totalInvoices: allInvoices.length,
        totalRevenue,
        paidAmount,
        unpaidAmount,
        partPaidAmount,
        overdueAmount,
        avgInvoiceValue,
        collectionRate,
        monthlyRevenue,
        outstandingInvoices: unpaidInvoices.length + partPaidInvoices.length,
    };
}

function generateFinancialChartData(
    allInvoices: any[],
    paidInvoices: any[],
    unpaidInvoices: any[],
    partPaidInvoices: any[]
): ChartData {
    // Revenue over time (last 6 months)
    const revenueOverTime = [];
    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = date.toISOString().slice(0, 7); // YYYY-MM format

        const monthInvoices = allInvoices.filter(invoice => {
            if (!invoice.createdAt) return false;
            // Handle both Date objects and string dates
            const invoiceDate = invoice.createdAt instanceof Date ?
                invoice.createdAt :
                new Date(invoice.createdAt);
            const invoiceMonth = invoiceDate.toISOString().slice(0, 7);
            return invoiceMonth === monthStr;
        });

        const revenue = monthInvoices.reduce((sum, invoice) => {
            return sum + safeParseAmount(invoice.totalAmount);
        }, 0);

        revenueOverTime.push({
            period: date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
            revenue,
            invoices: monthInvoices.length,
        });
    }

    // Invoice status breakdown
    const invoiceStatusBreakdown = [
        {
            status: 'Paid',
            count: paidInvoices.length,
            amount: paidInvoices.reduce((sum, inv) => sum + safeParseAmount(inv.totalAmount), 0)
        },
        {
            status: 'Unpaid',
            count: unpaidInvoices.length,
            amount: unpaidInvoices.reduce((sum, inv) => sum + safeParseAmount(inv.totalAmount), 0)
        },
        {
            status: 'Part Paid',
            count: partPaidInvoices.length,
            amount: partPaidInvoices.reduce((sum, inv) => sum + safeParseAmount(inv.totalAmount), 0)
        }
    ];

    // Monthly collections
    const monthlyCollections = [];
    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = date.toISOString().slice(0, 7);

        const monthPaid = paidInvoices.filter(inv => {
            const checkDate = (dateField: any) => {
                if (!dateField) return false;
                const date = dateField instanceof Date ? dateField : new Date(dateField);
                return date.toISOString().slice(0, 7) === monthStr;
            };
            return checkDate(inv.paidAt) || checkDate(inv.updatedAt);
        });

        const monthUnpaid = unpaidInvoices.filter(inv => {
            if (!inv.createdAt) return false;
            const invoiceDate = inv.createdAt instanceof Date ?
                inv.createdAt :
                new Date(inv.createdAt);
            return invoiceDate.toISOString().slice(0, 7) === monthStr;
        });

        const collected = monthPaid.reduce((sum, inv) => sum + safeParseAmount(inv.totalAmount), 0);
        const outstanding = monthUnpaid.reduce((sum, inv) => sum + safeParseAmount(inv.totalAmount), 0);

        monthlyCollections.push({
            month: date.toLocaleDateString('en-US', { month: 'short' }),
            collected,
            outstanding,
        });
    }

    // Payment trends
    const paymentTrends = monthlyCollections.map(month => ({
        month: month.month,
        paid: month.collected,
        unpaid: month.outstanding,
        partPaid: 0, // Could be calculated if we track partial payment dates
    }));

    return {
        revenueOverTime,
        invoiceStatusBreakdown,
        monthlyCollections,
        paymentTrends,
    };
}

export function FinancialDashboard() {
    const [mounted, setMounted] = useState(false);

    // Get operator settings
    const operatorCurrency = useOperatorCurrency();
    const operatorTimezone = useOperatorTimezone();

    // Fetch invoice data with pagination
    const { data: allInvoicesData, isLoading: allLoading, error: allError } = useInvoices({
        limit: 100,
        page: 1
    });
    const { data: paidInvoicesData, isLoading: paidLoading, error: paidError } = usePaidInvoices({
        limit: 100,
        page: 1
    });
    const { data: unpaidInvoicesData, isLoading: unpaidLoading, error: unpaidError } = useUnpaidInvoices({
        limit: 100,
        page: 1
    });
    const { data: partPaidInvoicesData, isLoading: partPaidLoading, error: partPaidError } = usePartPaidInvoices({
        limit: 100,
        page: 1
    });

    useEffect(() => {
        setMounted(true);
    }, []);

    const isLoading = allLoading || paidLoading || unpaidLoading || partPaidLoading;
    const hasError = allError || paidError || unpaidError || partPaidError;

    // Process data safely
    const allInvoices = allInvoicesData?.invoices || [];
    const paidInvoices = paidInvoicesData?.invoices || [];
    const unpaidInvoices = unpaidInvoicesData?.invoices || [];
    const partPaidInvoices = partPaidInvoicesData?.invoices || [];

    console.log('Financial Dashboard Data:', {
        allInvoices: allInvoices.length,
        paidInvoices: paidInvoices.length,
        unpaidInvoices: unpaidInvoices.length,
        partPaidInvoices: partPaidInvoices.length,
        hasError,
        isLoading
    });

    const metrics = mounted ? calculateFinancialMetrics(allInvoices, paidInvoices, unpaidInvoices, partPaidInvoices) : null;
    const chartData = mounted ? generateFinancialChartData(allInvoices, paidInvoices, unpaidInvoices, partPaidInvoices) : null;

    if (!mounted) {
        return <FinancialDashboardSkeleton />;
    }

    if (hasError) {
        return (
            <Alert className="m-4">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                    Failed to load financial data. Please try refreshing the page.
                    {process.env.NODE_ENV === 'development' && (
                        <pre className="mt-2 text-xs">{JSON.stringify({ allError, paidError, unpaidError, partPaidError }, null, 2)}</pre>
                    )}
                </AlertDescription>
            </Alert>
        );
    }

    if (isLoading) {
        return <FinancialDashboardSkeleton />;
    }

    // Show no data state if all invoice arrays are empty
    if (allInvoices.length === 0 && paidInvoices.length === 0 && unpaidInvoices.length === 0 && partPaidInvoices.length === 0) {
        return (
            <Alert className="m-4">
                <AlertDescription>
                    No invoice data found. Create some invoices to see financial metrics.
                </AlertDescription>
            </Alert>
        );
    }

    return (
        <div className="space-y-6">
            {/* Key Financial Metrics */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    title="Total Revenue"
                    value={formatCurrency(metrics?.totalRevenue || 0, operatorCurrency)}
                    change={{ value: 12.5, period: "from last month" }}
                    icon={DollarSign}
                    color="green"
                />
                <StatCard
                    title="Collected Amount"
                    value={formatCurrency(metrics?.paidAmount || 0, operatorCurrency)}
                    change={{ value: 8.2, period: "from last month" }}
                    icon={CreditCard}
                    color="blue"
                />
                <StatCard
                    title="Outstanding Amount"
                    value={formatCurrency(metrics?.unpaidAmount || 0, operatorCurrency)}
                    change={{ value: -3.1, period: "from last month" }}
                    icon={Clock}
                    color="yellow"
                />
                <StatCard
                    title="Overdue Amount"
                    value={formatCurrency(metrics?.overdueAmount || 0, operatorCurrency)}
                    change={{ value: -5.4, period: "from last month" }}
                    icon={AlertTriangle}
                    color="red"
                />
            </div>

            {/* Secondary Metrics */}
            <div className="grid gap-4 md:grid-cols-3">
                <StatCard
                    title="Collection Rate"
                    value={`${(metrics?.collectionRate || 0).toFixed(1)}%`}
                    change={{ value: 2.1, period: "from last month" }}
                    icon={TrendingUp}
                    color="green"
                />
                <StatCard
                    title="Avg Invoice Value"
                    value={formatCurrency(metrics?.avgInvoiceValue || 0, operatorCurrency)}
                    icon={Receipt}
                    color="blue"
                />
                <StatCard
                    title="Outstanding Invoices"
                    value={metrics?.outstandingInvoices?.toString() || "0"}
                    icon={FileText}
                    color="yellow"
                />
            </div>

            {/* Charts Row 1 */}
            <div className="grid gap-4 lg:grid-cols-2">
                <CustomAreaChart
                    title="Revenue Trend"
                    data={chartData?.revenueOverTime || []}
                    xDataKey="period"
                    yDataKey="revenue"
                    color="hsl(var(--chart-2))"
                />
                <CustomBarChart
                    title="Monthly Collections vs Outstanding"
                    data={chartData?.monthlyCollections || []}
                    xDataKey="month"
                    yDataKey="collected"
                    color="hsl(var(--chart-1))"
                />
            </div>

            {/* Charts Row 2 */}
            <div className="grid gap-4 lg:grid-cols-2">
                <CustomPieChart
                    title="Invoice Status Distribution"
                    data={chartData?.invoiceStatusBreakdown || []}
                    dataKey="amount"
                    nameKey="status"
                />
                <CustomLineChart
                    title="Invoice Count Over Time"
                    data={chartData?.revenueOverTime || []}
                    xDataKey="period"
                    yDataKey="invoices"
                    color="hsl(var(--chart-5))"
                />
            </div>

            {/* Recent Invoices and Summary Tables */}
            <div className="grid gap-4 lg:grid-cols-2">
                {/* Recent Unpaid Invoices */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5 text-red-500" />
                            Recent Unpaid Invoices
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {unpaidInvoices.slice(0, 5).map((invoice, index) => {
                                const isOverdue = invoice.dueDate && new Date(invoice.dueDate) < new Date();
                                const customerName = `${invoice.customerFirstName || ''} ${invoice.customerLastName || ''}`.trim() || 'Unknown Customer';
                                return (
                                    <div key={invoice.id || index} className={`flex justify-between items-center p-2 rounded ${isOverdue ? 'bg-red-50' : 'bg-yellow-50'}`}>
                                        <div>
                                            <p className="text-sm font-medium">Invoice #{invoice.invoiceNumber || invoice.id}</p>
                                            <p className="text-xs text-gray-500">{customerName}</p>
                                            <p className="text-xs text-gray-500">
                                                Due: {invoice.dueDate ? toOperatorDisplay(invoice.dueDate, operatorTimezone, "dd/MM/yy") : 'No due date'}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-medium">{formatCurrency(safeParseAmount(invoice.totalAmount), operatorCurrency)}</p>
                                            {isOverdue && <p className="text-xs text-red-600">Overdue</p>}
                                        </div>
                                    </div>
                                );
                            })}
                            {unpaidInvoices.length === 0 && (
                                <p className="text-sm text-gray-500 text-center py-4">No unpaid invoices</p>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Recent Paid Invoices */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <CreditCard className="h-5 w-5 text-green-500" />
                            Recent Payments
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {paidInvoices.slice(0, 5).map((invoice, index) => {
                                const customerName = `${invoice.customerFirstName || ''} ${invoice.customerLastName || ''}`.trim() || 'Unknown Customer';
                                return (
                                    <div key={invoice.id || index} className="flex justify-between items-center p-2 bg-green-50 rounded">
                                        <div>
                                            <p className="text-sm font-medium">Invoice #{invoice.invoiceNumber || invoice.id}</p>
                                            <p className="text-xs text-gray-500">{customerName}</p>
                                            <p className="text-xs text-gray-500">
                                                Paid: {invoice.paidAt ? toOperatorDisplay(invoice.paidAt, operatorTimezone, "dd/MM/yy") : 'Date unknown'}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-medium">{formatCurrency(safeParseAmount(invoice.totalAmount), operatorCurrency)}</p>
                                            <p className="text-xs text-green-600">Paid</p>
                                        </div>
                                    </div>
                                );
                            })}
                            {paidInvoices.length === 0 && (
                                <p className="text-sm text-gray-500 text-center py-4">No recent payments</p>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

function FinancialDashboardSkeleton() {
    return (
        <div className="space-y-6">
            {/* Key Metrics Skeleton */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-8 w-8 rounded-full" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-8 w-20 mb-2" />
                            <Skeleton className="h-3 w-16" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Secondary Metrics Skeleton */}
            <div className="grid gap-4 md:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-8 w-8 rounded-full" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-8 w-20" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Charts Skeleton */}
            <div className="grid gap-4 lg:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader>
                            <Skeleton className="h-6 w-40" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-[300px] w-full" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Tables Skeleton */}
            <div className="grid gap-4 lg:grid-cols-2">
                {Array.from({ length: 2 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader>
                            <Skeleton className="h-6 w-40" />
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {Array.from({ length: 5 }).map((_, j) => (
                                    <Skeleton key={j} className="h-16 w-full" />
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
} 