"use client";

import { Calendar, FileText, Target, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useConversionStats, useQuotes } from "~/hooks/queries/use-jobs";
import { fromCents } from "~/lib/utils/financial";

// Helper function to format currency (amount is already in proper currency units)
function formatCurrency(amount: number, currencySign: string): string {
    const formatted = amount.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    return `${currencySign}${formatted}`;
}

// Calculate time-based quote stats
function calculateQuoteStats(quotes: any[]) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay()); // Start of week (Sunday)
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Filter quotes by time periods
    const todayQuotes = quotes.filter(q =>
        new Date(q.createdAt) >= startOfToday
    );

    const thisWeekQuotes = quotes.filter(q =>
        new Date(q.createdAt) >= startOfWeek
    );

    const thisMonthQuotes = quotes.filter(q =>
        new Date(q.createdAt) >= startOfMonth
    );

    // Calculate values for each period (convert from cents to currency units)
    const todayValue = todayQuotes.reduce((sum, q) => sum + fromCents(q.totalPrice || 0), 0);
    const thisWeekValue = thisWeekQuotes.reduce((sum, q) => sum + fromCents(q.totalPrice || 0), 0);
    const thisMonthValue = thisMonthQuotes.reduce((sum, q) => sum + fromCents(q.totalPrice || 0), 0);

    return {
        today: {
            count: todayQuotes.length,
            value: todayValue
        },
        thisWeek: {
            count: thisWeekQuotes.length,
            value: thisWeekValue
        },
        thisMonth: {
            count: thisMonthQuotes.length,
            value: thisMonthValue
        }
    };
}

interface StatCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: React.ReactNode;
    isLoading?: boolean;
    variant?: 'blue' | 'green' | 'purple' | 'orange';
}

function StatCard({ title, value, subtitle, icon, isLoading, variant = 'blue' }: StatCardProps) {
    if (isLoading) {
        return (
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-4 w-4 rounded" />
                </CardHeader>
                <CardContent>
                    <Skeleton className="h-6 w-16 mb-1" />
                    <Skeleton className="h-3 w-24" />
                </CardContent>
            </Card>
        );
    }

    const variants = {
        blue: {
            card: "border-blue-200 bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/50 dark:border-blue-800",
            icon: "bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400",
            value: "text-blue-900 dark:text-blue-100"
        },
        green: {
            card: "border-green-200 bg-gradient-to-br from-green-50 to-emerald-100 dark:from-green-950/50 dark:to-emerald-900/50 dark:border-green-800",
            icon: "bg-green-100 text-green-600 dark:bg-green-900 dark:text-green-400",
            value: "text-green-900 dark:text-green-100"
        },
        purple: {
            card: "border-purple-200 bg-gradient-to-br from-purple-50 to-violet-100 dark:from-purple-950/50 dark:to-violet-900/50 dark:border-purple-800",
            icon: "bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-400",
            value: "text-purple-900 dark:text-purple-100"
        },
        orange: {
            card: "border-orange-200 bg-gradient-to-br from-orange-50 to-amber-100 dark:from-orange-950/50 dark:to-amber-900/50 dark:border-orange-800",
            icon: "bg-orange-100 text-orange-600 dark:bg-orange-900 dark:text-orange-400",
            value: "text-orange-900 dark:text-orange-100"
        }
    };

    const currentVariant = variants[variant];

    return (
        <Card className={`${currentVariant.card} transition-all duration-200 hover:shadow-md`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                    {title}
                </CardTitle>
                <div className={`p-2 rounded-md ${currentVariant.icon}`}>
                    {icon}
                </div>
            </CardHeader>
            <CardContent>
                <div className={`text-2xl font-bold ${currentVariant.value}`}>{value}</div>
                {subtitle && (
                    <p className="text-xs text-muted-foreground mt-1">
                        {subtitle}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}

export function BasicQuoteStats() {
    const currencySign = useOperatorCurrencySign();
    
    // Fetch ALL quotes and bookings for comprehensive stats
    const { data: conversionData, isLoading: conversionLoading, error: conversionError } = useConversionStats();

    const isLoading = conversionLoading;
    const error = conversionError;

    if (error) {
        return <div className="text-red-500 p-4">Error loading stats: {error.message}</div>;
    }

    // Use comprehensive data that includes all original quotes (current + converted)
    const allOriginalQuotes = conversionData?.recentQuotes || []; // Now includes ALL jobs that were originally quotes
    const quoteStats = calculateQuoteStats(allOriginalQuotes);
    
    // Use comprehensive data for conversion rate
    const totalQuotes = conversionData?.totalQuotes || 0;
    const totalBookings = conversionData?.totalBookings || 0;
    const conversionRate = conversionData?.conversionRate || 0;
    const convertedCustomers = conversionData?.convertedCustomers || 0;
    const totalQuoteCustomers = conversionData?.totalQuoteCustomers || 0;

    // Debug: Shows actual comprehensive data
    console.log("🔍 CONVERSION RATE DEBUG:", {
        totalQuotes,
        totalBookings,
        totalQuoteCustomers,
        convertedCustomers,
        conversionRate: `${conversionRate.toFixed(1)}%`,
        allOriginalQuotesCount: allOriginalQuotes.length,
        quoteStats,
        allOriginalQuotesSample: allOriginalQuotes.slice(0, 3),
        conversionData
    });

    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
            <StatCard
                title="Today"
                value={quoteStats.today.count}
                subtitle={isLoading ? "Loading..." : `${formatCurrency(quoteStats.today.value, currencySign)} value`}
                icon={<Calendar className="h-4 w-4" />}
                isLoading={isLoading}
                variant="blue"
            />

            <StatCard
                title="This Week"
                value={quoteStats.thisWeek.count}
                subtitle={isLoading ? "Loading..." : `${formatCurrency(quoteStats.thisWeek.value, currencySign)} value`}
                icon={<TrendingUp className="h-4 w-4" />}
                isLoading={isLoading}
                variant="green"
            />

            <StatCard
                title="This Month"
                value={quoteStats.thisMonth.count}
                subtitle={isLoading ? "Loading..." : `${formatCurrency(quoteStats.thisMonth.value, currencySign)} value`}
                icon={<FileText className="h-4 w-4" />}
                isLoading={isLoading}
                variant="purple"
            />

            <StatCard
                title="Conversion Rate"
                value={isLoading ? "Loading..." : `${conversionRate.toFixed(1)}%`}
                subtitle={isLoading ? "Loading..." : `Quote to booking conversion rate`}
                icon={<Target className="h-4 w-4" />}
                isLoading={isLoading}
                variant="orange"
            />
        </div>
    );
} 