"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import * as React from "react"
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator
} from "~/components/ui/breadcrumb"

// Map of path segments to display names
const pathMap: Record<string, string> = {
    dashboard: "Dashboard",
    settings: "Settings",
    "operator-settings": "Operator Settings",
    "journey-type": "Journey Type",
    "luggage-type": "Luggage Type",
    "vehicle-types": "Vehicle Types",
    "vehicle-classes": "Vehicle Classes",
    sources: "Sources",
    "email-templates": "Email Templates",
    "nominal-codes": "Nominal Codes",
    "decline-reasons": "Decline Reasons",
    // Add more mappings as needed
}


export function DynamicBreadcrumbs() {
    const pathname = usePathname()

    // Skip /tms and get remaining segments
    const segments = pathname.split('/').filter(Boolean)
    const tmsIndex = segments.indexOf('tms')
    const relevantSegments = segments.slice(tmsIndex + 1)

    if (relevantSegments.length === 0) {
        return null
    }

    // Build breadcrumb items
    const breadcrumbItems: React.ReactNode[] = []
    let currentPath = "/tms"


    // Process segments to build breadcrumbs
    relevantSegments.forEach((segment, index) => {
        currentPath += `/${segment}`
        const isLast = index === relevantSegments.length - 1

        // Display name from map or capitalize
        const displayName = pathMap[segment] ?? segment.charAt(0).toUpperCase() + segment.slice(1)

        if (isLast) {
            breadcrumbItems.push(
                <BreadcrumbItem key={segment}>
                    <BreadcrumbPage>{displayName}</BreadcrumbPage>
                </BreadcrumbItem>
            )
        } else {
            breadcrumbItems.push(
                <BreadcrumbItem key={segment} className="hidden md:block">
                    <BreadcrumbLink asChild>
                        <Link href={currentPath}>{displayName}</Link>
                    </BreadcrumbLink>
                </BreadcrumbItem>
            )
            breadcrumbItems.push(
                <BreadcrumbSeparator key={`${segment}-sep`} className="hidden md:block" />
            )
        }
    })

    return (
        <Breadcrumb>
            <BreadcrumbList>
                {breadcrumbItems}
            </BreadcrumbList>
        </Breadcrumb>
    )
} 