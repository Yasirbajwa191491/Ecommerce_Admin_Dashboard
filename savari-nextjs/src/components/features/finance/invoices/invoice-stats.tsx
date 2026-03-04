"use client";

import { AlertTriangle, Ban, CheckCircle, Clock, DollarSign, FileText, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrencySign } from "~/hooks";
import { useInvoiceStats } from "~/hooks/queries/use-invoices";
import { cn } from "~/lib/utils";
import { formatMoney } from "~/lib/utils/financial";

interface StatCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: React.ReactNode;
    trend?: 'up' | 'down' | 'neutral';
    variant?: 'default' | 'success' | 'warning' | 'danger';
    isLoading?: boolean;
}

// Helper function to format currency with thousand separators
function formatCurrencyWithCommas(amount: number, currencySign: string): string {
    const formatted = formatMoney(amount);
    // Add thousand separators
    const parts = formatted.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${currencySign}${parts.join('.')}`;
}

function StatCard({ title, value, subtitle, icon, trend, variant = 'default', isLoading }: StatCardProps) {
    if (isLoading) {
        return (
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-[100px]" />
                    <Skeleton className="h-4 w-4" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-[120px] mb-2" />
                    <Skeleton className="h-3 w-[80px]" />
                </CardContent>
            </Card>
        );
    }

    const cardVariants = {
        default: "border-border bg-card hover:bg-accent/50 transition-colors",
        success: "border-green-200 bg-gradient-to-br from-green-50 to-green-100 dark:border-green-800 dark:from-green-950 dark:to-green-900 hover:from-green-100 hover:to-green-200 dark:hover:from-green-900 dark:hover:to-green-800 transition-all",
        warning: "border-orange-200 bg-gradient-to-br from-orange-50 to-orange-100 dark:border-orange-800 dark:from-orange-950 dark:to-orange-900 hover:from-orange-100 hover:to-orange-200 dark:hover:from-orange-900 dark:hover:to-orange-800 transition-all",
        danger: "border-red-200 bg-gradient-to-br from-red-50 to-red-100 dark:border-red-800 dark:from-red-950 dark:to-red-900 hover:from-red-100 hover:to-red-200 dark:hover:from-red-900 dark:hover:to-red-800 transition-all",
    };

    const iconVariants = {
        default: "text-muted-foreground",
        success: "text-green-600 dark:text-green-400",
        warning: "text-orange-600 dark:text-orange-400",
        danger: "text-red-600 dark:text-red-400",
    };

    const valueVariants = {
        default: "text-foreground",
        success: "text-green-900 dark:text-green-100",
        warning: "text-orange-900 dark:text-orange-100",
        danger: "text-red-900 dark:text-red-100",
    };

    const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : null;

    return (
        <Card className={cn(cardVariants[variant], "shadow-sm")}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                    {title}
                </CardTitle>
                <div className={cn("h-5 w-5", iconVariants[variant])}>
                    {icon}
                </div>
            </CardHeader>
            <CardContent>
                <div className={cn("text-2xl font-bold", valueVariants[variant])}>
                    {value}
                </div>
                {subtitle && (
                    <div className="flex items-center text-xs text-muted-foreground mt-1">
                        {TrendIcon && <TrendIcon className="h-3 w-3 mr-1" />}
                        {subtitle}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export function InvoiceStats() {
    const { data: stats, isLoading, error } = useInvoiceStats();
    const currencySign = useOperatorCurrencySign();

    if (error) {
        return (
            <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
                <CardContent className="pt-6">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-4 w-4" />
                        <span className="text-sm">Failed to load invoice statistics</span>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
                title="Total Invoices"
                value={stats?.totalCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.totalValue || 0, currencySign)} total value`}
                icon={<FileText />}
                variant="default"
                isLoading={isLoading}
            />

            <StatCard
                title="Paid Invoices"
                value={stats?.paidCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.paidValue || 0, currencySign)} received`}
                icon={<CheckCircle />}
                variant="success"
                trend="up"
                isLoading={isLoading}
            />

            <StatCard
                title="Outstanding"
                value={stats?.unpaidCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.unpaidValue || 0, currencySign)} awaiting payment`}
                icon={<Clock />}
                variant="warning"
                isLoading={isLoading}
            />

            <StatCard
                title="Overdue"
                value={stats?.overdueCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.overdueValue || 0, currencySign)} past due`}
                icon={<AlertTriangle />}
                variant="danger"
                trend="down"
                isLoading={isLoading}
            />
        </div>
    );
}

export function InvoiceStatsDetailed() {
    const { data: stats, isLoading, error } = useInvoiceStats();
    const currencySign = useOperatorCurrencySign();

    if (error) {
        return (
            <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
                <CardContent className="pt-6">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                        <AlertTriangle className="h-4 w-4" />
                        <span className="text-sm">Failed to load invoice statistics</span>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
            <StatCard
                title="Total Invoices"
                value={stats?.totalCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.totalValue || 0, currencySign)}`}
                icon={<FileText />}
                variant="default"
                isLoading={isLoading}
            />

            <StatCard
                title="Paid"
                value={stats?.paidCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.paidValue || 0, currencySign)}`}
                icon={<CheckCircle />}
                variant="success"
                isLoading={isLoading}
            />

            <StatCard
                title="Part Paid"
                value={stats?.partPaidCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.partPaidValue || 0, currencySign)}`}
                icon={<DollarSign />}
                variant="warning"
                isLoading={isLoading}
            />

            <StatCard
                title="Unpaid"
                value={stats?.unpaidCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.unpaidValue || 0, currencySign)}`}
                icon={<Clock />}
                variant="default"
                isLoading={isLoading}
            />

            <StatCard
                title="Overdue"
                value={stats?.overdueCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.overdueValue || 0, currencySign)}`}
                icon={<AlertTriangle />}
                variant="danger"
                isLoading={isLoading}
            />

            <StatCard
                title="Voided"
                value={stats?.voidedCount || 0}
                subtitle={`${formatCurrencyWithCommas(stats?.voidedValue || 0, currencySign)}`}
                icon={<Ban />}
                variant="default"
                isLoading={isLoading}
            />
        </div>
    );
} 