"use client";
import { Skeleton } from "~/components/ui/skeleton";

export function OperatorSettingsSkeleton() {
    return (
        <main className="w-full space-y-8">
            <section>
                <Skeleton className="h-6 w-48 mb-2" />
                <Skeleton className="h-4 w-64 mb-4" />

                <div className="mt-4 w-[100px]">
                    <Skeleton className="h-[92px] w-[100px] rounded-lg" />
                    <Skeleton className="h-4 w-16 mt-2 mx-auto" />
                </div>
            </section>

            <Skeleton className="h-px w-full my-8" />

            <section>
                <Skeleton className="h-6 w-48 mb-2" />
                <Skeleton className="h-4 w-64 mb-6" />

                <div className="grid gap-6 sm:grid-cols-2">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="space-y-2">
                            <Skeleton className="h-5 w-24" />
                            <Skeleton className="h-10 w-full" />
                        </div>
                    ))}
                </div>

                <div className="mt-6 grid gap-6 sm:grid-cols-3">
                    {[...Array(3)].map((_, i) => (
                        <div key={i} className="space-y-2">
                            <Skeleton className="h-5 w-24" />
                            <Skeleton className="h-10 w-full" />
                        </div>
                    ))}
                </div>
            </section>

            <section className="mt-8 space-y-6">
                <Skeleton className="h-6 w-48 mb-2" />
                <div className="space-y-4">
                    <div className="flex items-center space-x-4">
                        <Skeleton className="h-5 w-5 rounded-full" />
                        <Skeleton className="h-5 w-24" />
                    </div>
                    <div className="flex items-center space-x-4">
                        <Skeleton className="h-5 w-5 rounded-full" />
                        <Skeleton className="h-5 w-24" />
                    </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-2 mt-6">
                    <div className="space-y-2">
                        <Skeleton className="h-5 w-32" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                    <div className="space-y-2">
                        <Skeleton className="h-5 w-32" />
                        <Skeleton className="h-10 w-full" />
                    </div>
                </div>
            </section>

            <div className="h-24" />
        </main>
    );
}