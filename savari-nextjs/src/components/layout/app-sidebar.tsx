"use client"

import {
    Banknote,
    Briefcase,
    Building,
    Car,
    Home,
    MapPin,
    Settings,
    User,
    Users,
} from "lucide-react"
import * as React from "react"

import { NavMain } from "~/components/layout/nav-main"
import { NavResources } from "~/components/layout/nav-resources"
import { NavUser } from "~/components/layout/nav-user"
import { TeamSwitcher } from "~/components/layout/team-switcher"
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarRail,
} from "~/components/ui/sidebar"
import { useCanAccessUserManagement } from "~/hooks/queries/use-auth"
import { useJobStatusCounts } from "~/hooks/queries/use-jobs"

export interface NavItem {
    title: string;
    url: string;
    icon?: React.ComponentType;
    isActive?: boolean;
    items?: NavSubItem[];
}

interface NavSubItem {
    title: string;
    url: string;
    requiresPermission?: boolean;
    count?: number;
}

type SidebarTeam = {
    id: string;
    name: string;
    logoUrl: string;
    plan: string;
};

export function AppSidebar({ teams = [], activeTeamId, ...props }: React.ComponentProps<typeof Sidebar> & { teams?: SidebarTeam[]; activeTeamId?: string }) {
    const canAccessUserManagement = useCanAccessUserManagement();
    // Re-enable job counts with better error handling
    const { data: statusCounts, error: statusCountsError, isLoading: isLoadingCounts } = useJobStatusCounts();

    // Use fallback counts if there's an error or still loading
    const safeStatusCounts = (statusCountsError || isLoadingCounts) ? { newQuotes: 0, newBookings: 0 } : statusCounts;

    // This is sample data.
    const data = {
        user: {
            name: "shadcn",
            email: "m@example.com",
            avatar: "/avatars/shadcn.jpg",
        },
        teams: [
            {
                name: "Acme Inc",
                logoUrl: "/avatars/shadcn.jpg",
                plan: "Enterprise",
            },
            {
                name: "Acme Corp.",
                logoUrl: "/avatars/shadcn.jpg",
                plan: "Startup",
            },
            {
                name: "Evil Corp.",
                logoUrl: "/avatars/shadcn.jpg",
                plan: "Free",
            },
        ],
        navMain: [
            {
                title: "Dashboard",
                url: "/tms/dashboard",
                icon: Home,
                isActive: true,
            },
            {
                title: "Jobs",
                url: "/tms/jobs/quotes",
                icon: Briefcase,
                count: (safeStatusCounts?.newQuotes || 0) + (safeStatusCounts?.newBookings || 0),
                items: [
                    {
                        title: "Quotes",
                        url: "/tms/jobs/quotes",
                        count: safeStatusCounts?.newQuotes || 0,
                    },
                    {
                        title: "Bookings",
                        url: "/tms/jobs/bookings",
                        count: safeStatusCounts?.newBookings || 0,
                    },
                    {
                        title: "Contracts",
                        url: "/tms/#",
                    },
                ],
            },
            {
                title: "Operations",
                url: "/tms/operations",
                icon: MapPin,
            },

            {
                title: "Finance",
                url: "/tms/#",
                icon: Banknote,
                items: [
                    {
                        title: "Invoices",
                        url: "/tms/finance/invoices",
                    },
                    {
                        title: "Payments",
                        url: "/tms/finance/payments",
                    },
                ],
            },
            {
                title: "Settings",
                url: "/tms/#",
                icon: Settings,
                items: [
                    {
                        title: "General",
                        url: "/tms/settings",
                    },
                    {
                        title: "Users",
                        url: "/tms/settings/user-management",
                        requiresPermission: true,
                    },
                    {
                        title: "Billing",
                        url: "/tms/#",
                    },
                    {
                        title: "Integrations",
                        url: "/tms/integrations",
                    },
                ],
            },
        ] as NavItem[],
        resources: [
            {
                name: "Customers",
                url: "/tms/customers",
                icon: Users,
            },
            {
                name: "Businesses",
                url: "/tms/businesses",
                icon: Building,
            },
            {
                name: "Vehicles",
                url: "/tms/vehicles",
                icon: Car,
            },
            {
                name: "Drivers",
                url: "/tms/drivers",
                icon: User,
            },
        ],
    }

    // Filter out menu items that require permissions the user doesn't have
    const navMainWithPermissions = React.useMemo(() => {
        // Instead of using JSON.parse/stringify, manually filter the items
        return data.navMain.map(item => {
            // Create a shallow copy of the item
            const filteredItem = { ...item };

            // If the item has sub-items, filter them
            if (filteredItem.items && Array.isArray(filteredItem.items)) {
                filteredItem.items = filteredItem.items.filter(subItem =>
                    !subItem.requiresPermission || canAccessUserManagement
                );
            }

            return filteredItem;
        });
    }, [canAccessUserManagement, data.navMain]);

    return (
        <Sidebar collapsible="icon" {...props}>
            <SidebarHeader>
                <TeamSwitcher />
            </SidebarHeader>
            <SidebarContent>
                <NavMain items={navMainWithPermissions} />
                <NavResources resources={data.resources} />
            </SidebarContent>
            <SidebarFooter>
                <NavUser />
            </SidebarFooter>
            <SidebarRail />
        </Sidebar>
    )
}