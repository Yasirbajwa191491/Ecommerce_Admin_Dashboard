"use client"

import {
    Briefcase,
    Car,
    Database,
    Mail,
    MapPin,
    Menu,
    Receipt,
    Tag,
    Truck,
    XCircle
} from "lucide-react"

import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarGroupContent,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarProvider,
    SidebarTrigger
} from "~/components/ui/sidebar"
import { useIsMobile } from "~/hooks/ui/use-mobile"
import { useSettings } from "~/lib/contexts/settings-context"

const data = {
    nav: [
        { name: "Operator Settings", icon: Tag },
        { name: "Journey Type", icon: MapPin },
        { name: "Luggage Type", icon: Briefcase },
        { name: "Vehicle Types", icon: Car },
        { name: "Vehicle Classes", icon: Truck },
        { name: "Sources", icon: Database },
        { name: "Email Templates", icon: Mail },
        { name: "Nominal Codes", icon: Receipt },
        { name: "Decline Reasons", icon: XCircle },
    ],
}

export function SettingsSidebar() {
    const isMobile = useIsMobile()
    const { activeItem, setActiveItem } = useSettings()

    return (
        <div className="overflow-hidden  rounded bg-sidebar  ">
            <SidebarProvider className="items-start h-full">
                {isMobile && (
                    <SidebarTrigger className="mb-4">
                        <Menu className="h-4 w-4" />
                        <span className="ml-2">Menu</span>
                    </SidebarTrigger>
                )}
                <Sidebar
                    className="md:flex"
                    collapsible={isMobile ? "offcanvas" : "none"}
                >
                    <SidebarContent>
                        <SidebarGroup>
                            <SidebarGroupContent>
                                <SidebarMenu>
                                    {data.nav.map((item) => {
                                        const isActive = item.name === activeItem;
                                        return (
                                            <SidebarMenuItem key={item.name} className="gap-4 font-normal">
                                                <SidebarMenuButton
                                                    asChild
                                                    isActive={isActive}
                                                >
                                                    <a href="#" onClick={(e) => {
                                                        e.preventDefault();
                                                        setActiveItem(item.name);
                                                    }}>
                                                        <item.icon className={`size-4 transition-all duration-300 ${isActive
                                                            ? "text-sidebar-foreground scale-110 rotate-12 font-semibold"
                                                            : "text-sidebar-foreground hover:text-sidebar-foreground hover:scale-110 hover:rotate-12 hover:font-semibold"
                                                            }`} />
                                                        <span className={`text-md transition-all duration-300 ${isActive
                                                            ? "text-sidebar-foreground font-semibold"
                                                            : "text-sidebar-foreground font-normal hover:text-sidebar-foreground hover:font-semibold"
                                                            }`}>{item.name}</span>
                                                    </a>
                                                </SidebarMenuButton>
                                            </SidebarMenuItem>
                                        );
                                    })}
                                </SidebarMenu>
                            </SidebarGroupContent>
                        </SidebarGroup>
                    </SidebarContent>
                </Sidebar>
            </SidebarProvider>
        </div>
    )
}
