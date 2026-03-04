"use client"

import { ChevronRight, type LucideIcon } from "lucide-react"
import Link from "next/link"

import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "~/components/ui/collapsible"
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from "~/components/ui/sidebar"

// Helper function to format count numbers for badges
function formatCount(count: number): string {
    if (count >= 1000) {
        return `${Math.floor(count / 1000)}k+`;
    }
    if (count > 99) {
        return '99+';
    }
    return count.toString();
}

export function NavMain({
    items,
}: {
    items: {
        title: string
        url: string
        icon?: LucideIcon
        isActive?: boolean
        count?: number
        items?: {
            title: string
            url: string
            count?: number
        }[]
    }[]
}) {
    return (
        <SidebarGroup>
            <SidebarGroupLabel>Platform</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    item.items && item.items.length > 0 ? (
                        // Items WITH subitems - use collapsible structure
                        <Collapsible
                            key={item.title}
                            asChild
                            defaultOpen={item.isActive}
                            className="group/collapsible"
                        >
                            <SidebarMenuItem>
                                <CollapsibleTrigger asChild>
                                    <SidebarMenuButton
                                        tooltip={item.title}
                                        className="group/trigger"
                                    >
                                        {item.icon && <item.icon />}
                                        <span>{item.title}</span>
                                        <div className="ml-auto flex items-center gap-2">
                                            {/* Show combined count when collapsed (only if submenu exists and has counts) */}
                                            {item.count !== undefined && item.count > 0 && (
                                                <div className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 text-xs font-medium text-white bg-blue-500 dark:bg-blue-600 rounded-full group-data-[state=open]/collapsible:hidden">
                                                    {formatCount(item.count)}
                                                </div>
                                            )}
                                            <ChevronRight className="h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                                        </div>
                                    </SidebarMenuButton>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                    <SidebarMenuSub>
                                        {item.items?.map((subItem) => (
                                            <SidebarMenuSubItem key={subItem.title}>
                                                <SidebarMenuSubButton asChild>
                                                    <Link href={subItem.url} className="flex items-center justify-between w-full group">
                                                        <span className="flex-1">{subItem.title}</span>
                                                        {subItem.count !== undefined && subItem.count > 0 && (
                                                            <div className={`
                                                                inline-flex items-center justify-center 
                                                                min-w-[20px] h-5 px-1.5 text-xs font-medium text-white 
                                                                rounded-full ml-auto flex-shrink-0
                                                                ${subItem.title === 'Quotes'
                                                                    ? 'bg-blue-500 dark:bg-blue-600'
                                                                    : subItem.title === 'Bookings'
                                                                        ? 'bg-green-500 dark:bg-green-600'
                                                                        : 'bg-gray-500 dark:bg-gray-600'
                                                                }
                                                            `}>
                                                                {formatCount(subItem.count)}
                                                            </div>
                                                        )}
                                                    </Link>
                                                </SidebarMenuSubButton>
                                            </SidebarMenuSubItem>
                                        ))}
                                    </SidebarMenuSub>
                                </CollapsibleContent>
                            </SidebarMenuItem>
                        </Collapsible>
                    ) : (
                        // Items WITHOUT subitems - simple button with direct link
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton asChild tooltip={item.title}>
                                <Link href={item.url}>
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                    {/* Show count for simple items if they have one */}
                                    {item.count !== undefined && item.count > 0 && (
                                        <div className="ml-auto inline-flex items-center justify-center w-5 h-5 text-xs font-medium text-white bg-blue-500 dark:bg-blue-600 rounded-full">
                                            {item.count > 99 ? '99+' : item.count}
                                        </div>
                                    )}
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    )
                ))}
            </SidebarMenu>
        </SidebarGroup>
    )
}
