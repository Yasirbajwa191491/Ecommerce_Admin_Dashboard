"use client"

import {
    BadgeCheck,
    ChevronsUpDown,
    LogOut
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import * as React from "react"
import stringToColor from "string-to-color"
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "~/components/ui/avatar"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from "~/components/ui/sidebar"

// Use the optimized auth context instead of individual hooks
import { useAuth } from "~/components/providers/auth-provider"
import { useSignOut } from "~/hooks/queries/use-auth"

function getInitials(name: string) {
    if (!name || typeof name !== "string") return "?"
    const words = name.trim().split(" ").filter(Boolean)
    if (words.length === 0) return "?"
    if (words.length === 1) return words[0]?.[0]?.toUpperCase() ?? "?"
    const first = words[0]?.[0] ?? ""
    const second = words[1]?.[0] ?? ""
    return (first + second).toUpperCase() || "?"
}

export function NavUser() {
    const { isMobile } = useSidebar()
    const router = useRouter()

    // Use auth context instead of individual hooks
    const { user, isLoading } = useAuth();
    const signOut = useSignOut();

    // Simple redirect logic when no user data
    React.useEffect(() => {
        if (!isLoading && !user && typeof window !== 'undefined') {
            const currentPath = window.location.pathname;
            const isPublicRoute = currentPath.startsWith('/login') ||
                currentPath.startsWith('/signup') ||
                currentPath.startsWith('/forgot-password') ||
                currentPath.startsWith('/reset-password') ||
                currentPath === '/';

            if (!isPublicRoute) {
                window.location.href = '/';
            }
        }
    }, [user, isLoading]);

    const handleLogout = async () => {
        try {
            await signOut.mutateAsync();
        } catch (error) {
        }
    }

    // Loading state
    if (isLoading) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <div className="flex items-center justify-center h-16 w-full">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-gray-900" />
                    </div>
                </SidebarMenuItem>
            </SidebarMenu>
        )
    }

    // No user data - show minimal state
    if (!user) {
        return (
            <SidebarMenu>
                <SidebarMenuItem>
                    <div className="flex items-center justify-center h-16 w-full">
                        <div className="text-sm text-muted-foreground">
                            No user data
                        </div>
                    </div>
                </SidebarMenuItem>
            </SidebarMenu>
        )
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                        >
                            <Avatar className="h-8 w-8 rounded-lg">
                                <AvatarImage src={user.image || undefined} alt={user.name || 'User'} />
                                <AvatarFallback
                                    className="rounded-lg flex items-center justify-center text-lg font-semibold"
                                    style={{ backgroundColor: stringToColor(user.name ?? "?"), color: "#fff" }}
                                >
                                    {getInitials(user.name ?? "")}
                                </AvatarFallback>
                            </Avatar>
                            <div className="grid flex-1 text-left text-sm leading-tight">
                                <span className="truncate font-medium">
                                    {user.firstName
                                        ? [user.firstName, user.lastName].filter(Boolean).join(" ")
                                        : user.name}
                                </span>
                                <span className="truncate text-xs">{user.email}</span>
                            </div>
                            <ChevronsUpDown className="ml-auto size-4" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
                        side={isMobile ? "bottom" : "right"}
                        align="end"
                        sideOffset={4}
                    >
                        <DropdownMenuLabel className="p-0 font-normal">
                            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                                <Avatar className="h-8 w-8 rounded-lg">
                                    <AvatarImage src={user.image || undefined} alt={user.name || 'User'} />
                                    <AvatarFallback
                                        className="rounded-lg flex items-center justify-center text-lg font-semibold"
                                        style={{ backgroundColor: stringToColor(user.name ?? "?"), color: "#fff" }}
                                    >
                                        {getInitials(user.name ?? "")}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="grid flex-1 text-left text-sm leading-tight">
                                    <span className="truncate font-medium">
                                        {user.firstName
                                            ? [user.firstName, user.lastName].filter(Boolean).join(" ")
                                            : user.name}
                                    </span>
                                    <span className="truncate text-xs">{user.email}</span>
                                </div>
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                            <DropdownMenuItem asChild>
                                <Link href="/tms/account">
                                    <BadgeCheck />
                                    Account
                                </Link>
                            </DropdownMenuItem>
                        </DropdownMenuGroup>
                        <DropdownMenuItem
                            onClick={handleLogout}
                            disabled={signOut.isPending}
                        >
                            <LogOut />
                            {signOut.isPending ? "Signing out..." : "Log out"}
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    )
}
