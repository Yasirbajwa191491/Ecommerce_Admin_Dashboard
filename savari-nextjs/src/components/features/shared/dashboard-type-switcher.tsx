"use client";

import { BarChart3, DollarSign, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "~/components/ui/tabs";

export type DashboardType = "sales" | "financial" | "operations";

interface DashboardTypeSwitcherProps {
    currentType: DashboardType;
    onTypeChange: (type: DashboardType) => void;
}

const DASHBOARD_TYPES = [
    {
        value: "sales" as const,
        label: "Sales Dashboard",
        icon: BarChart3,
        description: "Quotes, bookings, conversion rates",
    },
    {
        value: "financial" as const,
        label: "Financial Dashboard",
        icon: DollarSign,
        description: "Payments, invoices, revenue",
    },
    {
        value: "operations" as const,
        label: "Operations Dashboard",
        icon: Settings,
        description: "Drivers, vehicles, allocations",
    },
] as const;

export function DashboardTypeSwitcher({ currentType, onTypeChange }: DashboardTypeSwitcherProps) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Prevent hydration mismatch
    if (!mounted) {
        return (
            <div className="w-full">
                <div className="h-10 bg-gray-100 rounded-md animate-pulse" />
            </div>
        );
    }

    return (
        <div className="w-full">
            <Tabs value={currentType} onValueChange={(value) => onTypeChange(value as DashboardType)}>
                <TabsList className="grid w-full grid-cols-3">
                    {DASHBOARD_TYPES.map((type) => {
                        const Icon = type.icon;
                        return (
                            <TabsTrigger
                                key={type.value}
                                value={type.value}
                                className="flex items-center gap-2 text-sm font-medium"
                            >
                                <Icon className="h-4 w-4" />
                                <span className="hidden sm:inline">{type.label}</span>
                                <span className="sm:hidden">{type.value.charAt(0).toUpperCase() + type.value.slice(1)}</span>
                            </TabsTrigger>
                        );
                    })}
                </TabsList>
            </Tabs>

            {/* Description for current dashboard */}
            <div className="mt-2 text-center">
                <p className="text-sm text-muted-foreground">
                    {DASHBOARD_TYPES.find(type => type.value === currentType)?.description}
                </p>
            </div>
        </div>
    );
}

// Custom hook for managing dashboard type with localStorage
export function useDashboardType() {
    const [dashboardType, setDashboardType] = useState<DashboardType>("sales");
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);

        // Load from localStorage on mount
        try {
            const saved = localStorage.getItem("dashboard-type");
            if (saved && ["sales", "financial", "operations"].includes(saved)) {
                setDashboardType(saved as DashboardType);
            }
        } catch (error) {
        }
    }, []);

    const changeDashboardType = (type: DashboardType) => {
        setDashboardType(type);

        // Save to localStorage
        try {
            localStorage.setItem("dashboard-type", type);
        } catch (error) {
        }
    };

    return {
        dashboardType,
        changeDashboardType,
        mounted,
    };
} 