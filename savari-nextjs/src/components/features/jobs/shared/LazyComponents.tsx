"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "~/components/ui/skeleton";

// Lazy load heavy components with loading fallbacks
export const LazyMapView = dynamic(() => import("./MapView"), {
    loading: () => (
        <div className="w-full h-[300px] bg-muted/20 rounded-lg flex items-center justify-center">
            <div className="text-center space-y-2">
                <Skeleton className="h-4 w-32 mx-auto" />
                <Skeleton className="h-3 w-24 mx-auto" />
            </div>
        </div>
    ),
    ssr: false,
});

export const LazyLiveComments = dynamic(() => import("./LiveComments").then(mod => ({ default: mod.LiveComments })), {
    loading: () => (
        <div className="h-full flex flex-col">
            <div className="p-4 border-b">
                <Skeleton className="h-6 w-32" />
            </div>
            <div className="flex-1 p-4 space-y-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-12 w-3/4" />
                <Skeleton className="h-20 w-full" />
            </div>
        </div>
    ),
    ssr: false,
});

export const LazyJobPresence = dynamic(() => import("./JobPresence").then(mod => ({ default: mod.JobPresence })), {
    loading: () => (
        <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-4 w-16" />
        </div>
    ),
    ssr: false,
}); 