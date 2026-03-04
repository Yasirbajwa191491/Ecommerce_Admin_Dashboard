"use client";

import { ChevronsUpDown, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useAuth } from "~/components/providers/auth-provider";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuShortcut,
    DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { OperatorSwitchOverlay } from "~/components/ui/operator-switch-overlay";
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "~/components/ui/sidebar";
import { Skeleton } from "~/components/ui/skeleton";
import { useIsAdmin, useOperators } from "~/hooks/queries/use-auth";
import { useOperatorSettings } from "~/hooks/queries/use-operator-settings";
import { useOperatorSwitch } from "~/hooks/use-operator-switch";

function getInitials(name: string): string {
    return name
        .split(" ")
        .map((word) => word.charAt(0))
        .join("")
        .toUpperCase()
        .slice(0, 2);
}

export function TeamSwitcher() {
    const { isMobile } = useSidebar();
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [switchingToId, setSwitchingToId] = useState<string | null>(null);

    // Simplified data fetching - use auth context for faster updates
    const { operators: authOperators, activeOperator: contextActiveOperator, operatorsLoading, operatorsError } = useAuth();
    const { data: operatorsData, isLoading: isLoadingOperators } = useOperators();
    const { data: operatorSetting, isLoading: isOperatorSettingLoading } = useOperatorSettings();

    // Prioritize context data (which gets optimistic updates) over individual hook data
    const effectiveOperators = authOperators.length > 0 ? authOperators : (operatorsData?.operators || []);
    const effectiveActiveOperator = contextActiveOperator || operatorsData?.activeOperator;
    const effectiveLoading = operatorsLoading || isLoadingOperators;
    const isAdmin = useIsAdmin();

    // Use our enhanced operator switch hook with beautiful animation
    const {
        isOverlayVisible,
        fromOperator,
        toOperator,
        isLoading: isSwitching,
        switchOperator,
        hideOverlay
    } = useOperatorSwitch();

    // Clear switchingToId when the switching operation completes
    useEffect(() => {
        if (!isSwitching && switchingToId) {
            setSwitchingToId(null);
        }
    }, [isSwitching, switchingToId]);

    // Handle operator selection with optimistic updates
    const handleOperatorSelect = useCallback((operatorId: string) => {
        if (effectiveActiveOperator?.id === operatorId) {
            return; // Already selected
        }

        setSwitchingToId(operatorId);

        startTransition(() => {
            switchOperator(operatorId);
        });
    }, [effectiveActiveOperator?.id, switchOperator]);

    const handleAdminPanel = useCallback(() => {
        router.push("/admin/dashboard");
    }, [router]);

    // Show skeleton only when truly loading with no data
    if (effectiveLoading && effectiveOperators.length === 0) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                        <Skeleton className="w-10 h-10 rounded-lg" />
                        <div className="flex-1 space-y-1">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-3 w-1/2" />
                        </div>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        );
    }

    // Show error only if loading failed and no data
    if (operatorsError && effectiveOperators.length === 0) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg" className="text-destructive">
                        <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center">
                            ⚠️
                        </div>
                        <div className="flex-1">
                            <div className="text-sm font-medium">Error</div>
                            <div className="text-xs text-muted-foreground">
                                Failed to load operators
                            </div>
                        </div>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        );
    }

    const currentActiveOperator = effectiveActiveOperator;
    const isOverallSwitching = isSwitching || isPending;

    // No operators state
    if (effectiveOperators.length === 0 && !effectiveLoading) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton size="lg">
                        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                            <ChevronsUpDown className="w-5 h-5 text-muted-foreground" />
                        </div>
                        <div className="flex-1">
                            <div className="text-sm font-medium">No Operators</div>
                            <div className="text-xs text-muted-foreground">
                                Contact admin to join an organization
                            </div>
                        </div>
                    </SidebarMenuButton>
                </SidebarMenuItem>
            </SidebarMenu>
        );
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                            disabled={isOverallSwitching}
                        >
                            {currentActiveOperator ? (
                                <>
                                    <div className="flex items-center justify-center w-10 h-10 bg-slate-100 border border-slate-200 rounded-lg">
                                        {operatorSetting?.logoUrl ? (
                                            <img
                                                src={operatorSetting.logoUrl}
                                                alt={currentActiveOperator.name}
                                                className="w-8 h-8 rounded object-contain"
                                                onError={(e) => {
                                                    const target = e.target as HTMLImageElement;
                                                    target.style.display = 'none';
                                                }}
                                            />
                                        ) : (
                                            <div
                                                className="w-10 h-10 rounded-lg flex items-center justify-center text-lg font-semibold bg-slate-600 text-white"
                                            >
                                                {getInitials(currentActiveOperator?.name || '')}
                                            </div>
                                        )}
                                    </div>
                                    <div className="grid flex-1 text-left text-sm leading-tight">
                                        <span className="truncate font-semibold">{currentActiveOperator?.name}</span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            {currentActiveOperator?.plan || 'Free Plan'}
                                        </span>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="flex items-center justify-center w-10 h-10 bg-muted rounded-lg">
                                        <ChevronsUpDown className="w-5 h-5 text-muted-foreground" />
                                    </div>
                                    <div className="grid flex-1 text-left text-sm leading-tight">
                                        <span className="truncate font-semibold">Select Operator</span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            Choose an operator to continue
                                        </span>
                                    </div>
                                </>
                            )}
                            {isOverallSwitching && (
                                <div className="ml-auto w-4 h-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600"></div>
                            )}
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg"
                        align="start"
                        side={isMobile ? "bottom" : "right"}
                        sideOffset={4}
                    >
                        <DropdownMenuLabel className="text-muted-foreground text-xs">
                            {currentActiveOperator ? "Switch Operator" : "Select Operator"}
                        </DropdownMenuLabel>
                        {effectiveOperators.map((operator: any, index: number) => {
                            const isCurrentActive = currentActiveOperator?.id === operator.id;
                            const isSwitchingTo = switchingToId === operator.id;

                            // Use operator settings logo for current active operator, fallback to operator.logo for others
                            const operatorLogo = isCurrentActive && operatorSetting?.logoUrl
                                ? operatorSetting.logoUrl
                                : operator.logo;

                            return (
                                <DropdownMenuItem
                                    key={operator.id}
                                    onClick={() => handleOperatorSelect(operator.id)}
                                    className={`gap-2 p-2 ${isCurrentActive ? 'bg-accent' : ''}`}
                                    disabled={isOverallSwitching}
                                >
                                    <div className={`flex items-center justify-center w-10 h-10 ${isCurrentActive
                                        ? "bg-slate-100 border border-slate-200 rounded-lg"
                                        : "bg-slate-50 border border-slate-200 rounded-lg"
                                        }`}>
                                        {operatorLogo ? (
                                            <img
                                                src={operatorLogo}
                                                alt={operator.name}
                                                className="w-8 h-8 rounded object-contain"
                                                onError={(e) => {
                                                    const target = e.target as HTMLImageElement;
                                                    target.style.display = 'none';
                                                }}
                                            />
                                        ) : (
                                            <div
                                                className="w-10 h-10 rounded-lg flex items-center justify-center text-lg font-semibold bg-slate-600 text-white"
                                            >
                                                {getInitials(operator.name)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <div className="truncate font-medium">{operator.name}</div>
                                        <div className="text-xs text-muted-foreground">
                                            {operator.plan || 'Free Plan'}
                                        </div>
                                    </div>
                                    {isSwitchingTo && (
                                        <div className="w-4 h-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600"></div>
                                    )}
                                    {isCurrentActive && !isSwitchingTo && (
                                        <div className="w-2 h-2 bg-primary rounded-full" />
                                    )}
                                    <DropdownMenuShortcut>⌘{index + 1}</DropdownMenuShortcut>
                                </DropdownMenuItem>
                            );
                        })}

                        {/* Admin Panel option */}
                        {isAdmin && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    onClick={handleAdminPanel}
                                    className="gap-2 p-2"
                                    disabled={isOverallSwitching}
                                >
                                    <div className="flex items-center justify-center w-10 h-10 bg-red-600 text-white rounded-lg">
                                        <Settings className="w-5 h-5 text-white" />
                                    </div>
                                    <span>Admin Panel</span>
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
            <OperatorSwitchOverlay
                isVisible={isOverlayVisible}
                fromOperator={fromOperator}
                toOperator={toOperator}
                isLoading={isSwitching}
                onComplete={hideOverlay}
            />
        </SidebarMenu>
    );
} 