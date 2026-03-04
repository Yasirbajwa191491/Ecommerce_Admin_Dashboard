"use client";

import { ArrowLeft, Settings } from "lucide-react";
import { useRouter } from "next/navigation";
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "~/components/ui/sidebar";

export function AdminTeamSwitcher() {
    const router = useRouter();

    const handleBackToSystem = () => {
        router.push("/tms/dashboard");
    };

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton
                    size="lg"
                    onClick={handleBackToSystem}
                    className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                    <div className="flex items-center justify-center w-10 h-10 bg-red-600 text-white rounded-lg">
                        <Settings className="w-5 h-5" />
                    </div>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                        <span className="truncate font-semibold">Admin Panel</span>
                        <span className="truncate text-xs text-muted-foreground">
                            System Administration
                        </span>
                    </div>
                    <ArrowLeft className="ml-auto size-4 text-muted-foreground" />
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    );
} 