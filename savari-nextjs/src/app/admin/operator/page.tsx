import { Suspense } from "react";
import OperatorAdminPageClient from "~/components/features/admin/OperatorAdminPageClient";
import { Skeleton } from "~/components/ui/skeleton";
import { getAllOperators } from "~/server/operators";
import { getAdminSessionOrThrow } from "~/server/services/require-user";

function OperatorPageSkeleton() {
    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="space-y-2">
                    <Skeleton className="h-8 w-32" />
                    <Skeleton className="h-4 w-64" />
                </div>
                <Skeleton className="h-9 w-32" />
            </div>
            <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="border rounded-lg p-4">
                        <div className="flex items-center justify-between">
                            <div className="space-y-2">
                                <Skeleton className="h-5 w-48" />
                                <Skeleton className="h-4 w-32" />
                            </div>
                            <Skeleton className="h-8 w-8" />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

export default async function OperatorAdminPage() {
    try {
        // Verify admin access server-side
        await getAdminSessionOrThrow();

        // Fetch initial operators data server-side
        const operators = await getAllOperators();

        return (
            <Suspense fallback={<OperatorPageSkeleton />}>
                <OperatorAdminPageClient initialOperators={operators} />
            </Suspense>
        );
    } catch (error) {
        return (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Operators</h1>
                        <p className="text-muted-foreground">
                            Manage transport operators and their settings
                        </p>
                    </div>
                </div>
                <div className="text-center py-8">
                    <p className="text-destructive">
                        Access denied. You don't have permission to view this page.
                    </p>
                </div>
            </div>
        );
    }
} 