"use client";

import { Filter, Search } from "lucide-react";
import { useCallback, useState } from "react";
import { PaymentStats } from "~/components/features/finance/payments/payment-stats";
import { PaymentsTable } from "~/components/features/finance/payments/payments-table";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { Separator } from "~/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { paymentTypes } from "~/db/schema/payment-schema";
import type { PaymentQueryParams } from "~/lib/types/payments";

const PAYMENT_STATUS_TABS = [
    { value: "all", label: "All Payments" },
    { value: "succeeded", label: "Successful" },
    { value: "pending", label: "Pending" },
    { value: "refund", label: "Refunds" },
    { value: "failed", label: "Failed" },
] as const;

const TIME_PERIOD_TABS = [
    { value: "all", label: "All Time" },
    { value: "today", label: "Today" },
    { value: "week", label: "This Week" },
    { value: "month", label: "This Month" },
    { value: "quarter", label: "This Quarter" },
] as const;

export default function PaymentsPage() {
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedStatus, setSelectedStatus] = useState<string>("all");
    const [selectedMethod, setSelectedMethod] = useState<string>("all");
    const [selectedPeriod, setSelectedPeriod] = useState<string>("all");

    const [queryParams, setQueryParams] = useState<Partial<PaymentQueryParams>>({
        page: 1,
        limit: 20,
    });

    const handleStatusChange = useCallback((status: string) => {
        setSelectedStatus(status);
        setQueryParams(prev => ({
            ...prev,
            page: 1,
            status: status === "all" ? undefined : status
        }));
    }, []);

    const handleMethodChange = useCallback((method: string) => {
        setSelectedMethod(method);
        setQueryParams(prev => ({
            ...prev,
            page: 1,
            paymentType: method === "all" ? undefined : method
        }));
    }, []);

    const handleSearch = useCallback((term: string) => {
        setSearchTerm(term);
        setQueryParams(prev => ({
            ...prev,
            page: 1,
            search: term || undefined
        }));
    }, []);

    const handlePeriodChange = useCallback((period: string) => {
        setSelectedPeriod(period);
        const now = new Date();
        let dateFrom: Date | undefined;

        switch (period) {
            case "today":
                dateFrom = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                break;
            case "week":
                const weekStart = new Date(now);
                weekStart.setDate(now.getDate() - now.getDay());
                dateFrom = weekStart;
                break;
            case "month":
                dateFrom = new Date(now.getFullYear(), now.getMonth(), 1);
                break;
            case "quarter":
                const quarterStart = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);
                dateFrom = quarterStart;
                break;
            default:
                dateFrom = undefined;
        }

        setQueryParams(prev => ({
            ...prev,
            page: 1,
            dateFrom
        }));
    }, []);

    return (
        <div className="container mx-auto py-6 space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Payments</h1>
                    <p className="text-muted-foreground">
                        Track and manage incoming payments from customers
                    </p>
                </div>
            </div>

            {/* Statistics Dashboard */}
            <PaymentStats />

            {/* Filters Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                        <Filter className="h-5 w-5" />
                        Filters & Search
                    </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Search */}
                    <div className="flex items-center gap-4">
                        <div className="relative flex-1 max-w-sm">
                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search by invoice number, payment ID, or notes..."
                                value={searchTerm}
                                onChange={(e) => handleSearch(e.target.value)}
                                className="pl-9"
                            />
                        </div>

                        {/* Payment Method Filter */}
                        <Select value={selectedMethod} onValueChange={handleMethodChange}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Payment Method" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Methods</SelectItem>
                                {paymentTypes.map((method) => (
                                    <SelectItem key={method} value={method}>
                                        {method}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <Separator />

                    {/* Status Filter Tabs */}
                    <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">Filter by Status</h4>
                        <Tabs
                            value={selectedStatus}
                            onValueChange={handleStatusChange}
                            className="w-full"
                        >
                            <TabsList className="grid w-full grid-cols-5">
                                {PAYMENT_STATUS_TABS.map((tab) => (
                                    <TabsTrigger
                                        key={tab.value}
                                        value={tab.value}
                                        className="text-sm"
                                    >
                                        {tab.label}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>
                    </div>

                    <Separator />

                    {/* Time Period Filter */}
                    <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">Time Period</h4>
                        <Tabs
                            value={selectedPeriod}
                            onValueChange={handlePeriodChange}
                            className="w-full"
                        >
                            <TabsList className="grid w-full grid-cols-5">
                                {TIME_PERIOD_TABS.map((tab) => (
                                    <TabsTrigger
                                        key={tab.value}
                                        value={tab.value}
                                        className="text-sm"
                                    >
                                        {tab.label}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>
                    </div>
                </CardContent>
            </Card>

            {/* Payments Table */}
            <PaymentsTable
                params={queryParams}
                showTitle={true}
            />
        </div>
    );
} 