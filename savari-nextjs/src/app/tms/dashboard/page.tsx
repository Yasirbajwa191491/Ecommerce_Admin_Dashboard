"use client";

import { AlertCircle } from "lucide-react";
import { Suspense } from "react";
import { DashboardTypeSwitcher, useDashboardType } from "~/components/features/shared/dashboard-type-switcher";
import { FinancialDashboard } from "~/components/features/shared/dashboards/financial-dashboard";
import { OperationsDashboard } from "~/components/features/shared/dashboards/operations-dashboard";
import { SalesDashboard } from "~/components/features/shared/dashboards/sales-dashboard";
import { useAuth } from "~/components/providers/auth-provider";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Card, CardContent } from "~/components/ui/card";
import { Skeleton } from "~/components/ui/skeleton";
import { useActiveOperator } from "~/hooks/queries/use-auth";

// Error Boundary Component
function ErrorDisplay({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  return (
    <Alert className="border-red-200 bg-red-50">
      <AlertCircle className="h-4 w-4 text-red-600" />
      <AlertDescription className="text-red-800">
        {error.message || "An error occurred while loading data"}
        {onRetry && (
          <button
            onClick={onRetry}
            className="ml-2 text-sm underline hover:no-underline"
          >
            Try again
          </button>
        )}
      </AlertDescription>
    </Alert>
  );
}

// Welcome Section Component
function WelcomeSection() {
  const { user } = useAuth();
  const activeOperator = useActiveOperator();

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {getGreeting()}, {user?.name || "there"}! 👋
        </h1>
        <p className="text-muted-foreground">
          Welcome to your TMS dashboard. Here's what's happening with your business today.
        </p>
      </div>


    </div>
  );
}

// Dashboard Content Component
function DashboardContent() {
  const { dashboardType, changeDashboardType, mounted } = useDashboardType();

  if (!mounted) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-full" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-4 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Dashboard Type Switcher */}
      <DashboardTypeSwitcher
        currentType={dashboardType}
        onTypeChange={changeDashboardType}
      />

      {/* Dashboard Content */}
      <Suspense fallback={<DashboardSkeleton />}>
        {dashboardType === "sales" && <SalesDashboard />}
        {dashboardType === "financial" && <FinancialDashboard />}
        {dashboardType === "operations" && <OperationsDashboard />}
      </Suspense>
    </div>
  );
}

// Loading Skeleton Component
function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Key Metrics Skeleton */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <Skeleton className="h-4 w-24 mb-2" />
                  <Skeleton className="h-8 w-16" />
                </div>
                <Skeleton className="h-8 w-8 rounded-full" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Skeleton */}
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <Skeleton className="h-6 w-40 mb-4" />
              <Skeleton className="h-[300px] w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// Main Dashboard Page Component
export default function DashboardPage() {
  const { user } = useAuth();
  const activeOperator = useActiveOperator();

  // Check for authentication issues
  if (!user) {
    return (
      <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
        <ErrorDisplay
          error={new Error("Please log in to view your dashboard")}
          onRetry={() => window.location.href = '/'}
        />
      </div>
    );
  }

  // Check for operator context issues
  if (!activeOperator) {
    return (
      <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
        <ErrorDisplay
          error={new Error("No active operator selected. Please select an operator to continue.")}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 p-4 md:p-8 pt-6">
      <Suspense fallback={<Skeleton className="h-20 w-full" />}>
        <WelcomeSection />
      </Suspense>

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}
