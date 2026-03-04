"use client"

import { Download, RefreshCw, X } from "lucide-react"
import { useState } from "react"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { Card, CardContent } from "~/components/ui/card"
import { useVersionCheck } from "~/hooks/queries/use-version-check"
import { cn } from "~/lib/utils"

export function UpdateNotification() {
    const { hasUpdate, versionInfo, refreshApp, dismissUpdate } = useVersionCheck()
    const [isRefreshing, setIsRefreshing] = useState(false)

    // Don't render anything if no update is available
    if (!hasUpdate) return null

    const handleRefresh = () => {
        setIsRefreshing(true)
        // Add a small delay for better UX
        setTimeout(() => {
            refreshApp()
        }, 500)
    }

    return (
        <div className="fixed top-4 right-4 z-50 max-w-sm animate-in slide-in-from-top-2 duration-300">
            <Card className="border-blue-200 bg-blue-50/95 backdrop-blur-sm shadow-lg">
                <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                        {/* Icon */}
                        <div className="flex-shrink-0">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100">
                                <Download className="h-4 w-4 text-blue-600" />
                            </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 space-y-2">
                            <div className="flex items-center gap-2">
                                <h4 className="text-sm font-semibold text-blue-900">
                                    Update Available
                                </h4>
                                {versionInfo?.version && (
                                    <Badge variant="secondary" className="text-xs">
                                        v{versionInfo.version}
                                    </Badge>
                                )}
                            </div>

                            <p className="text-xs text-blue-700">
                                A new version of the app is available. Click refresh to get the latest features and improvements.
                            </p>

                            {/* Actions */}
                            <div className="flex items-center gap-2 pt-1">
                                <Button
                                    size="sm"
                                    onClick={handleRefresh}
                                    disabled={isRefreshing}
                                    className="h-7 text-xs bg-blue-600 hover:bg-blue-700"
                                >
                                    <RefreshCw
                                        className={cn(
                                            "mr-1 h-3 w-3",
                                            isRefreshing && "animate-spin"
                                        )}
                                    />
                                    {isRefreshing ? "Refreshing..." : "Refresh Now"}
                                </Button>

                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={dismissUpdate}
                                    className="h-7 text-xs text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                                >
                                    Later
                                </Button>
                            </div>
                        </div>

                        {/* Close button */}
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={dismissUpdate}
                            className="flex-shrink-0 h-6 w-6 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-100"
                        >
                            <X className="h-3 w-3" />
                        </Button>
                    </div>

                    {/* Progress indicator when refreshing */}
                    {isRefreshing && (
                        <div className="mt-3 overflow-hidden rounded-full bg-blue-200">
                            <div className="h-1 bg-blue-600 animate-pulse" style={{ width: '100%' }} />
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}

/**
 * Compact version for smaller screens or different placements
 */
export function UpdateNotificationCompact() {
    const { hasUpdate, refreshApp, dismissUpdate } = useVersionCheck()
    const [isRefreshing, setIsRefreshing] = useState(false)

    if (!hasUpdate) return null

    const handleRefresh = () => {
        setIsRefreshing(true)
        setTimeout(() => refreshApp(), 300)
    }

    return (
        <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-2 duration-300">
            <div className="flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-white shadow-lg">
                <Download className="h-4 w-4" />
                <span className="text-sm font-medium">Update available</span>
                <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    className="h-7 text-xs bg-white text-blue-600 hover:bg-blue-50"
                >
                    <RefreshCw
                        className={cn(
                            "mr-1 h-3 w-3",
                            isRefreshing && "animate-spin"
                        )}
                    />
                    {isRefreshing ? "..." : "Refresh"}
                </Button>
                <Button
                    size="sm"
                    variant="ghost"
                    onClick={dismissUpdate}
                    className="h-6 w-6 p-0 text-white hover:bg-blue-700"
                >
                    <X className="h-3 w-3" />
                </Button>
            </div>
        </div>
    )
} 