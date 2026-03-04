"use client";

import { Calendar, CreditCard, DollarSign, PieChart, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "~/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Progress } from "~/components/ui/progress";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { usePaymentStats } from "~/hooks/queries/use-payments";
import { cn } from "~/lib/utils";
import { fromCents } from "~/lib/utils/financial";

// Helper function to format currency with thousand separators
function formatCurrencyWithCommas(amount: number, currencySign: string): string {
    const formatted = amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    return `${currencySign}${formatted}`;
}

interface StatCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: React.ReactNode;
    trend?: 'up' | 'down' | 'neutral';
    variant?: 'default' | 'success' | 'warning' | 'danger';
    isLoading?: boolean;
}

function StatCard({ title, value, subtitle, icon, trend, variant = 'default', isLoading }: StatCardProps) {
    if (isLoading) {
        return (
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-4 rounded" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-8 w-20 mb-2" />
                    <Skeleton className="h-3 w-32" />
                </CardContent>
            </Card>
        );
    }

    const cardVariants = {
        default: "border-border hover:border-border/80",
        success: "border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/50 dark:to-emerald-950/50 dark:border-green-800",
        warning: "border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 dark:from-orange-950/50 dark:to-amber-950/50 dark:border-orange-800",
        danger: "border-red-200 bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-950/50 dark:to-rose-950/50 dark:border-red-800"
    };

    const trendColors = {
        up: "text-green-600 dark:text-green-400",
        down: "text-red-600 dark:text-red-400",
        neutral: "text-muted-foreground"
    };

    return (
        <Card className={cn(
            "transition-all duration-200 hover:shadow-md cursor-pointer",
            cardVariants[variant]
        )}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                    {title}
                </CardTitle>
                <div className={cn(
                    "p-2 rounded-md",
                    variant === 'success' && "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400",
                    variant === 'warning' && "bg-orange-100 text-orange-600 dark:bg-orange-900 dark:text-orange-400",
                    variant === 'danger' && "bg-red-100 text-red-600 dark:bg-red-900 dark:text-red-400",
                    variant === 'default' && "bg-muted text-muted-foreground"
                )}>
                    {icon}
                </div>
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold flex items-center gap-2">
                    {value}
                    {trend && (
                        <div className={cn("flex items-center text-sm", trendColors[trend])}>
                            {trend === 'up' && <TrendingUp className="h-4 w-4" />}
                            {trend === 'down' && <TrendingUp className="h-4 w-4" />}
                        </div>
                    )}
                </div>
                {subtitle && (
                    <p className="text-xs text-muted-foreground mt-1">
                        {subtitle}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

function PaymentMethodBreakdown({ isLoading }: { isLoading: boolean }) {
    const { data: stats } = usePaymentStats();
    const currencySign = useOperatorCurrencySign();

    if (isLoading || !stats) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Payment Methods</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="space-y-2">
                            <div className="flex justify-between">
                                <Skeleton className="h-4 w-20" />
                                <Skeleton className="h-4 w-16" />
                            </div>
                            <Skeleton className="h-2 w-full" />
                        </div>
                    ))}
                </CardContent>
            </Card>
        );
    }

    const methodIcons: Record<string, React.ReactNode> = {
        'Card': <CreditCard className="h-4 w-4" />,
        'Cash': <DollarSign className="h-4 w-4" />,
        'Bank Transfer': <TrendingUp className="h-4 w-4" />,
        'Bank Transfer (Manual)': <TrendingUp className="h-4 w-4" />,
        'Bank Transfer (Wonderful)': <TrendingUp className="h-4 w-4" />,
        'Cheque': <Calendar className="h-4 w-4" />,
    };

    const methodColors: Record<string, string> = {
        'Card': 'bg-blue-500',
        'Cash': 'bg-green-500',
        'Bank Transfer': 'bg-purple-500',
        'Bank Transfer (Manual)': 'bg-purple-600',
        'Bank Transfer (Wonderful)': 'bg-purple-400',
        'Cheque': 'bg-orange-500',
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                    <PieChart className="h-5 w-5" />
                    Payment Methods
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {stats.methodBreakdown.map((method) => (
                    <div key={method.method} className="space-y-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className={cn(
                                    "p-1 rounded",
                                    methodColors[method.method] || 'bg-gray-500'
                                )}>
                                    <div className="text-white">
                                        {methodIcons[method.method] || <DollarSign className="h-4 w-4" />}
                                    </div>
                                </div>
                                <span className="font-medium">{method.method}</span>
                                <Badge variant="secondary">{method.count}</Badge>
                            </div>
                            <div className="text-right">
                                <div className="font-medium">
                                    {formatCurrencyWithCommas(fromCents(method.amount), currencySign)}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                    {method.percentage.toFixed(1)}%
                                </div>
                            </div>
                        </div>
                        <Progress
                            value={method.percentage}
                            className="h-2"
                            style={{
                                '--progress-background': methodColors[method.method] || '#6b7280'
                            } as React.CSSProperties}
                        />
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}

export function PaymentStats() {
    const { data: stats, isLoading, error } = usePaymentStats();
    const currencySign = useOperatorCurrencySign();
    const router = useRouter();

    if (error) {
        return (
            <Card className="border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950">
                <CardContent className="pt-6">
                    <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                        <span>Failed to load payment statistics. Please try again.</span>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <div className="grid gap-6">
            {/* Main Statistics Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    title="Today's Payments"
                    value={stats ? formatCurrencyWithCommas(fromCents(stats.todayAmount), currencySign) : "Loading..."}
                    subtitle={`${stats?.todayCount || 0} payments today`}
                    icon={<Calendar className="h-4 w-4" />}
                    variant="default"
                    isLoading={isLoading}
                />

                <StatCard
                    title="This Week"
                    value={stats ? formatCurrencyWithCommas(fromCents(stats.thisWeekAmount), currencySign) : "Loading..."}
                    subtitle={`${stats?.thisWeekCount || 0} payments this week`}
                    icon={<Calendar className="h-4 w-4" />}
                    variant="default"
                    trend="up"
                    isLoading={isLoading}
                />

                <StatCard
                    title="This Month"
                    value={stats ? formatCurrencyWithCommas(fromCents(stats.thisMonthAmount), currencySign) : "Loading..."}
                    subtitle={`${stats?.thisMonthCount || 0} payments this month`}
                    icon={<TrendingUp className="h-4 w-4" />}
                    variant="warning"
                    trend="up"
                    isLoading={isLoading}
                />

                <StatCard
                    title="Average Payment"
                    value={stats ? formatCurrencyWithCommas(fromCents(stats.averagePayment), currencySign) : "Loading..."}
                    subtitle="Per transaction"
                    icon={<PieChart className="h-4 w-4" />}
                    variant="default"
                    isLoading={isLoading}
                />
            </div>

            {/* Payment Method Breakdown */}
            <div className="grid gap-6 md:grid-cols-3">
                <div className="md:col-span-1">
                    <PaymentMethodBreakdown isLoading={isLoading} />
                </div>

                {/* Recent Activity Card */}
                <div className="md:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg">Recent Activity</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {isLoading ? (
                                <div className="space-y-3">
                                    {[1, 2, 3].map((i) => (
                                        <div key={i} className="flex justify-between items-center">
                                            <div className="space-y-1">
                                                <Skeleton className="h-4 w-32" />
                                                <Skeleton className="h-3 w-24" />
                                            </div>
                                            <Skeleton className="h-4 w-20" />
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {stats?.recentPayments.slice(0, 5).map((payment) => (
                                        <div
                                            key={payment.id}
                                            className={cn(
                                                "flex justify-between items-center p-3 rounded-lg bg-muted/50",
                                                payment.invoiceId && "cursor-pointer hover:bg-muted/70 transition-colors"
                                            )}
                                            onClick={() => {
                                                if (payment.invoiceId) {
                                                    router.push(`/tms/finance/invoices/${payment.invoiceId}`);
                                                }
                                            }}
                                        >
                                            <div>
                                                <div className="font-medium">
                                                    {payment.invoiceNumber ? `Invoice ${payment.invoiceNumber}` : 'General Payment'}
                                                </div>
                                                <div className="text-sm text-muted-foreground flex items-center gap-2">
                                                    {methodIcons[payment.paymentType] || <DollarSign className="h-3 w-3" />}
                                                    {payment.paymentType}
                                                    {payment.paymentDate && (
                                                        <span>• {new Date(payment.paymentDate).toLocaleDateString()}</span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="font-medium text-green-600 dark:text-green-400">
                                                    +{formatCurrencyWithCommas(fromCents(payment.amount), currencySign)}
                                                </div>
                                                {payment.status === 'refund' && (
                                                    <Badge variant="destructive" className="text-xs">Refund</Badge>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}

// Icon mapping for method icons in recent activity
const methodIcons: Record<string, React.ReactNode> = {
    'Card': <CreditCard className="h-3 w-3" />,
    'Cash': <DollarSign className="h-3 w-3" />,
    'Bank Transfer': <TrendingUp className="h-3 w-3" />,
    'Bank Transfer (Manual)': <TrendingUp className="h-3 w-3" />,
    'Bank Transfer (Wonderful)': <TrendingUp className="h-3 w-3" />,
    'Cheque': <Calendar className="h-3 w-3" />,
}; 