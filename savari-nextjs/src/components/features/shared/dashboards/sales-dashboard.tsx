"use client";

import { BarChart3, CheckCircle, DollarSign, Quote, Target, TrendingDown, TrendingUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { CustomAreaChart, CustomBarChart, CustomLineChart, CustomPieChart, StatCard } from "~/components/ui/charts";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrency, useOperatorTimezone } from "~/hooks/queries/use-auth";
import { useBookings, useQuotes } from "~/hooks/queries/use-jobs";
import { formatCurrency } from "~/lib/utils/currency";

interface SalesMetrics {
    quotesThisMonth: number;
    bookingsThisMonth: number;
    bookedRevenue: number;
    declinedRevenue: number;
    avgQuoteValue: number;
    avgBookingValue: number;
    avgConversionRate: number;
    quotesThisWeek: number;
    bookingsThisWeek: number;
    // Changes from previous periods
    quotesChange: { value: number; isPositive: boolean };
    bookingsChange: { value: number; isPositive: boolean };
    bookedRevenueChange: { value: number; isPositive: boolean };
    declinedRevenueChange: { value: number; isPositive: boolean };
}

interface ChartData {
    conversionOverTime: Array<{ period: string; rate: number; quotes: number; bookings: number }>;
    salesByWeekday: Array<{ day: string; amount: number }>;
    quoteStatusBreakdown: Array<{ status: string; count: number }>;
    monthlyRevenue: Array<{ month: string; revenue: number }>;
}

function calculateSalesMetrics(quotes: any[], bookings: any[]): SalesMetrics {
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const twoMonthsAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    // This month vs last month
    const quotesThisMonth = quotes.filter(quote => {
        const createdDate = new Date(quote.createdAt);
        return createdDate >= oneMonthAgo;
    }).length;

    const quotesLastMonth = quotes.filter(quote => {
        const createdDate = new Date(quote.createdAt);
        return createdDate >= twoMonthsAgo && createdDate < oneMonthAgo;
    }).length;

    const bookingsThisMonth = bookings.filter(booking => {
        const createdDate = new Date(booking.createdAt);
        return createdDate >= oneMonthAgo;
    }).length;

    const bookingsLastMonth = bookings.filter(booking => {
        const createdDate = new Date(booking.createdAt);
        return createdDate >= twoMonthsAgo && createdDate < oneMonthAgo;
    }).length;

    // This week vs last week
    const quotesThisWeek = quotes.filter(quote => {
        const createdDate = new Date(quote.createdAt);
        return createdDate >= oneWeekAgo;
    }).length;

    const quotesLastWeek = quotes.filter(quote => {
        const createdDate = new Date(quote.createdAt);
        return createdDate >= twoWeeksAgo && createdDate < oneWeekAgo;
    }).length;

    const bookingsThisWeek = bookings.filter(booking => {
        const createdDate = new Date(booking.createdAt);
        return createdDate >= oneWeekAgo;
    }).length;

    // Revenue calculations
    const bookedRevenueThisMonth = bookings
        .filter(booking => {
            const createdDate = new Date(booking.createdAt);
            return createdDate >= oneMonthAgo;
        })
        .reduce((sum, booking) => {
            const amount = typeof booking.totalPrice === 'number' ? booking.totalPrice : 0;
            return sum + amount;
        }, 0);

    const bookedRevenueLastMonth = bookings
        .filter(booking => {
            const createdDate = new Date(booking.createdAt);
            return createdDate >= twoMonthsAgo && createdDate < oneMonthAgo;
        })
        .reduce((sum, booking) => {
            const amount = typeof booking.totalPrice === 'number' ? booking.totalPrice : 0;
            return sum + amount;
        }, 0);

    // Declined revenue calculations (from declined quotes)
    const declinedQuotesThisMonth = quotes.filter(quote => {
        const createdDate = new Date(quote.createdAt);
        const isDeclined = quote.quoteStatus === 'Declined' || quote.status === 'Declined';
        return createdDate >= oneMonthAgo && isDeclined;
    });

    const declinedQuotesLastMonth = quotes.filter(quote => {
        const createdDate = new Date(quote.createdAt);
        const isDeclined = quote.quoteStatus === 'Declined' || quote.status === 'Declined';
        return createdDate >= twoMonthsAgo && createdDate < oneMonthAgo && isDeclined;
    });

    const declinedRevenueThisMonth = declinedQuotesThisMonth.reduce((sum, quote) => {
        const amount = typeof quote.totalPrice === 'number' ? quote.totalPrice : 0;
        return sum + amount;
    }, 0);

    const declinedRevenueLastMonth = declinedQuotesLastMonth.reduce((sum, quote) => {
        const amount = typeof quote.totalPrice === 'number' ? quote.totalPrice : 0;
        return sum + amount;
    }, 0);

    const totalRevenue = bookings.reduce((sum, booking) => {
        const amount = typeof booking.totalPrice === 'number' ? booking.totalPrice : 0;
        return sum + amount;
    }, 0);

    const avgQuoteValue = quotes.length > 0 ?
        quotes.reduce((sum, quote) => {
            const amount = typeof quote.totalPrice === 'number' ? quote.totalPrice : 0;
            return sum + amount;
        }, 0) / quotes.length : 0;

    const avgBookingValue = bookings.length > 0 ? totalRevenue / bookings.length : 0;

    // Calculate percentage changes
    const calculateChange = (current: number, previous: number) => {
        if (previous === 0) return { value: 0, isPositive: current >= 0 };
        const change = ((current - previous) / previous) * 100;
        return { value: Math.abs(change), isPositive: change >= 0 };
    };

    // Average conversion rate (overall)
    const avgConversionRate = quotesThisMonth > 0 ? (bookingsThisMonth / quotesThisMonth) * 100 : 0;

    return {
        quotesThisMonth,
        bookingsThisMonth,
        bookedRevenue: bookedRevenueThisMonth,
        declinedRevenue: declinedRevenueThisMonth,
        avgQuoteValue,
        avgBookingValue,
        avgConversionRate,
        quotesThisWeek,
        bookingsThisWeek,
        quotesChange: calculateChange(quotesThisMonth, quotesLastMonth),
        bookingsChange: calculateChange(bookingsThisMonth, bookingsLastMonth),
        bookedRevenueChange: calculateChange(bookedRevenueThisMonth, bookedRevenueLastMonth),
        declinedRevenueChange: calculateChange(declinedRevenueThisMonth, declinedRevenueLastMonth),
    };
}

function generateChartData(quotes: any[], bookings: any[]): ChartData {
    // Conversion over time (last 30 days)
    const conversionOverTime = [];
    for (let i = 29; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];

        const dayQuotes = quotes.filter(q => {
            const createdDate = new Date(q.createdAt);
            return createdDate.toISOString().split('T')[0] === dateStr;
        }).length;
        const dayBookings = bookings.filter(b => {
            const createdDate = new Date(b.createdAt);
            return createdDate.toISOString().split('T')[0] === dateStr;
        }).length;

        conversionOverTime.push({
            period: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            rate: dayQuotes > 0 ? (dayBookings / dayQuotes) * 100 : 0,
            quotes: dayQuotes,
            bookings: dayBookings,
        });
    }

    // Sales by weekday
    const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const salesByWeekday = weekdays.map(day => {
        const dayIndex = weekdays.indexOf(day);
        const dayBookings = bookings.filter(booking => {
            const bookingDate = new Date(booking.createdAt);
            return bookingDate.getDay() === (dayIndex + 1) % 7; // Adjust for Monday start
        });

        const amount = dayBookings.reduce((sum, booking) => {
            const value = typeof booking.totalPrice === 'number' ? booking.totalPrice : 0;
            return sum + value;
        }, 0);

        return { day: day.slice(0, 3), amount };
    });

    // Quote status breakdown
    const statusCounts = quotes.reduce((acc, quote) => {
        const status = quote.status || 'Pending';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const quoteStatusBreakdown = Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count,
    }));

    // Monthly revenue (last 6 months)
    const monthlyRevenue = [];
    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = date.toISOString().slice(0, 7); // YYYY-MM format

        const monthBookings = bookings.filter(b => {
            const createdDate = new Date(b.createdAt);
            return createdDate.toISOString().slice(0, 7) === monthStr;
        });
        const revenue = monthBookings.reduce((sum, booking) => {
            const amount = typeof booking.totalPrice === 'number' ? booking.totalPrice : 0;
            return sum + amount;
        }, 0);

        monthlyRevenue.push({
            month: date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
            revenue,
        });
    }

    return {
        conversionOverTime,
        salesByWeekday,
        quoteStatusBreakdown,
        monthlyRevenue,
    };
}

export function SalesDashboard() {
    const [mounted, setMounted] = useState(false);
    const router = useRouter();

    // Get operator settings
    const operatorCurrency = useOperatorCurrency();
    const operatorTimezone = useOperatorTimezone();

    // Fetch quotes and bookings data
    const { data: quotesData, isLoading: quotesLoading, error: quotesError } = useQuotes({ limit: 100 });
    const { data: bookingsData, isLoading: bookingsLoading, error: bookingsError } = useBookings({ limit: 100 });

    useEffect(() => {
        setMounted(true);
    }, []);

    const isLoading = quotesLoading || bookingsLoading;
    const hasError = quotesError || bookingsError;

    // Process data
    const quotes = quotesData?.jobs || [];
    const bookings = bookingsData?.jobs || [];

    const metrics = mounted ? calculateSalesMetrics(quotes, bookings) : null;
    const chartData = mounted ? generateChartData(quotes, bookings) : null;

    if (!mounted) {
        return <SalesDashboardSkeleton />;
    }

    if (hasError) {
        return (
            <Alert className="m-4">
                <AlertDescription>
                    Failed to load sales data. Please try refreshing the page.
                </AlertDescription>
            </Alert>
        );
    }

    if (isLoading) {
        return <SalesDashboardSkeleton />;
    }

    return (
        <div className="space-y-6">
            {/* Monthly Metrics Heading */}
            <div className="space-y-2">
                <h2 className="text-xl font-semibold text-gray-900">Monthly</h2>
                <p className="text-sm text-gray-600">Key performance metrics for this month</p>
            </div>

            {/* Monthly Key Metrics */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    title="Quotes"
                    value={metrics?.quotesThisMonth || 0}
                    change={{
                        value: metrics?.quotesChange.value || 0,
                        period: "from last month",
                        isPositive: metrics?.quotesChange.isPositive ?? true
                    }}
                    icon={Quote}
                    color="blue"
                />
                <StatCard
                    title="Bookings"
                    value={metrics?.bookingsThisMonth || 0}
                    change={{
                        value: metrics?.bookingsChange.value || 0,
                        period: "from last month",
                        isPositive: metrics?.bookingsChange.isPositive ?? true
                    }}
                    icon={CheckCircle}
                    color="green"
                />
                <StatCard
                    title="Booked Revenue"
                    value={formatCurrency(metrics?.bookedRevenue || 0, operatorCurrency)}
                    change={{
                        value: metrics?.bookedRevenueChange.value || 0,
                        period: "from last month",
                        isPositive: metrics?.bookedRevenueChange.isPositive ?? true
                    }}
                    icon={DollarSign}
                    color="green"
                />
                <StatCard
                    title="Declined Revenue"
                    value={formatCurrency(metrics?.declinedRevenue || 0, operatorCurrency)}
                    change={{
                        value: metrics?.declinedRevenueChange.value || 0,
                        period: "from last month",
                        isPositive: !(metrics?.declinedRevenueChange.isPositive ?? true)
                    }}
                    icon={TrendingDown}
                    color="red"
                />
            </div>

            {/* Average Metrics */}
            <div className="grid gap-4 md:grid-cols-3">
                <StatCard
                    title="Avg Quote Value"
                    value={formatCurrency(metrics?.avgQuoteValue || 0, operatorCurrency)}
                    icon={BarChart3}
                    color="blue"
                />
                <StatCard
                    title="Avg Booking Value"
                    value={formatCurrency(metrics?.avgBookingValue || 0, operatorCurrency)}
                    icon={TrendingUp}
                    color="green"
                />
                <StatCard
                    title="Avg Conversion Rate"
                    value={`${(metrics?.avgConversionRate || 0).toFixed(1)}%`}
                    icon={Target}
                    color="purple"
                />
            </div>

            {/* Charts Row 1 */}
            <div className="grid gap-4 lg:grid-cols-2">
                <CustomLineChart
                    title="Conversion Rate Over Time"
                    data={chartData?.conversionOverTime || []}
                    xDataKey="period"
                    yDataKey="rate"
                    color="hsl(var(--chart-5))"
                />
                <CustomAreaChart
                    title="Monthly Revenue Trend"
                    data={chartData?.monthlyRevenue || []}
                    xDataKey="month"
                    yDataKey="revenue"
                    color="hsl(var(--chart-2))"
                />
            </div>

            {/* Charts Row 2 */}
            <div className="grid gap-4 lg:grid-cols-2">
                <CustomBarChart
                    title="Sales by Weekday"
                    data={chartData?.salesByWeekday || []}
                    xDataKey="day"
                    yDataKey="amount"
                    color="hsl(var(--chart-1))"
                />
                <CustomPieChart
                    title="Quote Status Breakdown"
                    data={chartData?.quoteStatusBreakdown || []}
                    dataKey="count"
                    nameKey="status"
                />
            </div>

            {/* Recent Activity Table */}
            <Card>
                <CardHeader>
                    <CardTitle>Recent Quotes & Bookings</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                            <div>
                                <h4 className="font-medium mb-2">Recent Quotes</h4>
                                <div className="space-y-2">
                                    {quotes.length > 0 ? quotes.slice(0, 5).map((quote, index) => (
                                        <div
                                            key={quote.id || index}
                                            className="flex justify-between items-center p-2 bg-gray-50 rounded cursor-pointer hover:bg-gray-100 transition-colors"
                                            onClick={() => router.push(`/tms/jobs/quotes/${quote.id}`)}
                                        >
                                            <div>
                                                <p className="text-sm font-medium">Quote #{quote.id}</p>
                                                <p className="text-xs text-gray-500">
                                                    {quote.customer ? `${quote.customer.firstName} ${quote.customer.lastName || ''}`.trim() : 'Unknown Customer'}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-sm font-medium">{formatCurrency(quote.totalPrice || 0, operatorCurrency)}</p>
                                                <p className="text-xs text-gray-500">{quote.status || 'Pending'}</p>
                                            </div>
                                        </div>
                                    )) : (
                                        <p className="text-sm text-gray-500 italic">No recent quotes</p>
                                    )}
                                </div>
                            </div>
                            <div>
                                <h4 className="font-medium mb-2">Recent Bookings</h4>
                                <div className="space-y-2">
                                    {bookings.length > 0 ? bookings.slice(0, 5).map((booking, index) => (
                                        <div
                                            key={booking.id || index}
                                            className="flex justify-between items-center p-2 bg-green-50 rounded cursor-pointer hover:bg-green-100 transition-colors"
                                            onClick={() => router.push(`/tms/jobs/bookings/${booking.id}`)}
                                        >
                                            <div>
                                                <p className="text-sm font-medium">Booking #{booking.id}</p>
                                                <p className="text-xs text-gray-500">
                                                    {booking.customer ? `${booking.customer.firstName} ${booking.customer.lastName || ''}`.trim() : 'Unknown Customer'}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-sm font-medium">{formatCurrency(booking.totalPrice || 0, operatorCurrency)}</p>
                                                <p className="text-xs text-gray-500">{booking.status || 'Confirmed'}</p>
                                            </div>
                                        </div>
                                    )) : (
                                        <p className="text-sm text-gray-500 italic">No recent bookings</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

function SalesDashboardSkeleton() {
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
        </div>
    );
} 