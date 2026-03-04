import { type Metadata } from "next";
import {
    Separator
} from "~/components/ui/separator";

import { ErrorBoundary } from '../../components/error-boundary';
import { GlobalSearch } from '../../components/features/shared/global-search';
import { AppSidebar } from '../../components/layout/app-sidebar';
import { DynamicBreadcrumbs } from '../../components/layout/breadcrumbs';
import { AuthProvider } from '../../components/providers/auth-provider';
import { IntercomProvider } from '../../components/providers/intercom-provider';
import { QueryProvider } from '../../components/providers/query-provider';
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger
} from '../../components/ui/sidebar';

export const metadata: Metadata = {
    title: "Savari TMS",
    description: "The Ecosystem for the Coach Industry",
    icons: [{ rel: "icon", url: "/favicon.ico" }],
};

interface TmsLayoutProps {
    children: React.ReactNode;
}

export default async function TmsLayout({ children }: TmsLayoutProps) {
    return (
        <ErrorBoundary>
            <QueryProvider>
                <AuthProvider>
                    <IntercomProvider>
                        <ErrorBoundary>
                            <SidebarProvider>
                                <ErrorBoundary>
                                    <AppSidebar />
                                </ErrorBoundary>
                                <SidebarInset className="w-[80%]">
                                    <ErrorBoundary>
                                        <header className="flex h-16 shrink-0 items-center justify-between border-b transition-[width,height]">
                                            <div className="flex items-center gap-2 px-4">
                                                <SidebarTrigger className="-ml-1" />
                                                <Separator
                                                    orientation="vertical"
                                                    className="mr-2 data-[orientation=vertical]:h-4"
                                                />
                                                <DynamicBreadcrumbs />
                                            </div>
                                            <div className="px-4">
                                                <GlobalSearch />
                                            </div>
                                        </header>
                                    </ErrorBoundary>
                                    <ErrorBoundary>
                                        <main className="flex-1 p-4">
                                            {children}
                                        </main>
                                    </ErrorBoundary>
                                </SidebarInset>
                            </SidebarProvider>
                        </ErrorBoundary>
                    </IntercomProvider>
                </AuthProvider>
            </QueryProvider>
        </ErrorBoundary>
    );
}
