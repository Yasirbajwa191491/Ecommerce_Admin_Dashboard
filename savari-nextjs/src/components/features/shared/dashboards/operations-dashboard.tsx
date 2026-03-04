"use client";

import { AlertTriangle, Calendar, Car, CheckCircle, MapPin, TrendingUp, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { CustomBarChart, CustomLineChart, CustomPieChart, StatCard } from "~/components/ui/charts";
import { Skeleton } from "~/components/ui/skeleton";
import { useDrivers } from "~/hooks/queries/use-drivers";
import { useJobMovementsSummary } from "~/hooks/queries/use-operations";
import { useVehicles } from "~/hooks/queries/use-vehicles";

interface OperationsMetrics {
    totalDrivers: number;
    activeDrivers: number;
    availableDrivers: number;
    totalVehicles: number;
    activeVehicles: number;
    availableVehicles: number;
    assignedMovements: number;
    unassignedMovements: number;
    todayJobs: number;
    completedJobs: number;
    driverUtilization: number;
    vehicleUtilization: number;
}

interface ChartData {
    driverActivityOverTime: Array<{ period: string; active: number; available: number }>;
    vehicleUsageBreakdown: Array<{ status: string; count: number }>;
    weeklyJobDistribution: Array<{ day: string; jobs: number; completed: number }>;
    movementStatusBreakdown: Array<{ status: string; count: number }>;
}

function calculateOperationsMetrics(
    drivers: any[],
    vehicles: any[],
    movements: any[]
): OperationsMetrics {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Driver metrics - check for multiple possible status fields
    const activeDrivers = drivers.filter(driver =>
        driver.status === 'Active' || 
        driver.isActive === true ||
        driver.status === true ||
        (!driver.status && driver.isActive !== false) // Default to active if status is unclear
    ).length;

    const availableDrivers = drivers.filter(driver => {
        const isActive = driver.status === 'Active' || 
                        driver.isActive === true ||
                        driver.status === true ||
                        (!driver.status && driver.isActive !== false);
        const hasJob = driver.currentJobId || driver.jobId || driver.assignedJobId;
        return isActive && !hasJob;
    }).length;

    // Vehicle metrics - check for multiple possible status fields  
    const activeVehicles = vehicles.filter(vehicle =>
        vehicle.status === 'Active' || 
        vehicle.isActive === true ||
        vehicle.status === true ||
        (!vehicle.status && vehicle.isActive !== false) // Default to active if status is unclear
    ).length;

    const availableVehicles = vehicles.filter(vehicle => {
        const isActive = vehicle.status === 'Active' || 
                        vehicle.isActive === true ||
                        vehicle.status === true ||
                        (!vehicle.status && vehicle.isActive !== false);
        const hasJob = vehicle.currentJobId || vehicle.jobId || vehicle.assignedJobId;
        return isActive && !hasJob;
    }).length;

    // Movement metrics - flatten movements from all jobs
    const allMovements = movements.flatMap(job => job.movements || []);
    
    console.log('Movement Assignment Analysis:', {
        totalJobs: movements.length,
        totalMovements: allMovements.length,
        movementSample: allMovements.slice(0, 5).map(movement => ({
            id: movement.id,
            driverCount: movement.driver ? movement.driver.length : 0,
            vehicleCount: movement.vehicle ? movement.vehicle.length : 0,
            hasDriver: movement.driver && movement.driver.length > 0,
            hasVehicle: movement.vehicle && movement.vehicle.length > 0,
            isFullyAssigned: movement.driver && movement.driver.length > 0 && movement.vehicle && movement.vehicle.length > 0
        }))
    });

    // A movement is considered "assigned" only if it has BOTH driver AND vehicle
    const assignedMovements = allMovements.filter(movement => {
        const hasDriver = movement.driver && movement.driver.length > 0;
        const hasVehicle = movement.vehicle && movement.vehicle.length > 0;
        return hasDriver && hasVehicle; // Must have BOTH
    }).length;

    // A movement is "unassigned" if it's missing either driver OR vehicle (or both)
    const unassignedMovements = allMovements.filter(movement => {
        const hasDriver = movement.driver && movement.driver.length > 0;
        const hasVehicle = movement.vehicle && movement.vehicle.length > 0;
        return !hasDriver || !hasVehicle; // Missing driver OR vehicle (or both)
    }).length;

    console.log('Assignment Breakdown:', {
        totalMovements: allMovements.length,
        assignedMovements,
        unassignedMovements,
        shouldAddUp: assignedMovements + unassignedMovements === allMovements.length
    });

    // Today's jobs - check movements for today's date
    const todayJobs = allMovements.filter(movement => {
        if (!movement.dateTime) return false;
        // Handle both Date objects and string dates
        const movementDate = movement.dateTime instanceof Date ? 
            movement.dateTime : 
            new Date(movement.dateTime);
        return movementDate >= todayStart && movementDate < new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
    }).length;

    const completedJobs = allMovements.filter(movement =>
        movement.status === 'Completed' || 
        movement.status === 'Delivered' ||
        movement.status === 'Complete'
    ).length;

    // Utilization rates
    const driverUtilization = drivers.length > 0 ? (activeDrivers / drivers.length) * 100 : 0;
    const vehicleUtilization = vehicles.length > 0 ? (activeVehicles / vehicles.length) * 100 : 0;

    const result = {
        totalDrivers: drivers.length,
        activeDrivers,
        availableDrivers,
        totalVehicles: vehicles.length,
        activeVehicles,
        availableVehicles,
        assignedMovements,
        unassignedMovements,
        todayJobs,
        completedJobs,
        driverUtilization,
        vehicleUtilization,
    };

    
    return result;
}

function generateOperationsChartData(
    drivers: any[],
    vehicles: any[],
    movements: any[]
): ChartData {
    // Driver activity over time (last 7 days)
    const driverActivityOverTime = [];
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        // This would ideally come from historical data
        // For now, using current data as mock
        const active = drivers.filter(d =>
            d.status === 'Active' ||
            d.isActive === true ||
            d.status === true ||
            (!d.status && d.isActive !== false)
        ).length;
        const available = drivers.filter(d => {
            const isActive = d.status === 'Active' ||
                d.isActive === true ||
                d.status === true ||
                (!d.status && d.isActive !== false);
            const hasJob = d.currentJobId || d.jobId || d.assignedJobId;
            return isActive && !hasJob;
        }).length;

        driverActivityOverTime.push({
            period: date.toLocaleDateString('en-US', { weekday: 'short' }),
            active,
            available,
        });
    }

    // Vehicle usage breakdown
    const vehicleStatusCounts = vehicles.reduce((acc, vehicle) => {
        let status = 'Unknown';
        if (vehicle.status === 'Active' || vehicle.isActive === true || vehicle.status === true) {
            status = 'Active';
        } else if (vehicle.status === 'Maintenance') {
            status = 'Maintenance';
        } else if (vehicle.status === 'Inactive' || vehicle.isActive === false || vehicle.status === false) {
            status = 'Inactive';
        }
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const vehicleUsageBreakdown = Object.entries(vehicleStatusCounts).map(([status, count]) => ({
        status,
        count,
    }));

    // Weekly job distribution - flatten movements from all jobs
    const allMovements = movements.flatMap(job => job.movements || []);

    const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weeklyJobDistribution = weekdays.map((day, index) => {
        const dayMovements = allMovements.filter(movement => {
            if (!movement.dateTime) return false;
            // Handle both Date objects and string dates
            const movementDate = movement.dateTime instanceof Date ?
                movement.dateTime :
                new Date(movement.dateTime);
            return movementDate.getDay() === (index + 1) % 7; // Adjust for Monday start
        });

        const completed = dayMovements.filter(m =>
            m.status === 'Completed' ||
            m.status === 'Delivered' ||
            m.status === 'Complete'
        ).length;

        return {
            day,
            jobs: dayMovements.length,
            completed,
        };
    });

    // Movement status breakdown
    const movementStatusCounts = allMovements.reduce((acc, movement) => {
        const status = movement.status || 'Pending';
        acc[status] = (acc[status] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const movementStatusBreakdown = Object.entries(movementStatusCounts).map(([status, count]) => ({
        status,
        count,
    }));

    return {
        driverActivityOverTime,
        vehicleUsageBreakdown,
        weeklyJobDistribution,
        movementStatusBreakdown,
    };
}

export function OperationsDashboard() {
    const [mounted, setMounted] = useState(false);
    const [forceRender, setForceRender] = useState(false);

    // Fetch operational data
    const { data: driversData, isLoading: driversLoading, error: driversError } = useDrivers({
        limit: 100,
        page: 1
    });
    const { data: vehiclesData, isLoading: vehiclesLoading, error: vehiclesError } = useVehicles({
        limit: 100,
        page: 1
    });

    // Fix: Now properly pass selectedDate as Date object
    const movementsQuery = useJobMovementsSummary({
        limit: 100,
        page: 1,
        selectedDate: new Date(), // Re-enabled with proper Date object
        status: 'Confirmed'
    });

    const { data: movementsData, isLoading: movementsLoading, error: movementsError } = movementsQuery;

    useEffect(() => {
        setMounted(true);
    }, []);

    // Add timeout to force render if stuck loading for more than 10 seconds
    useEffect(() => {
        const timeout = setTimeout(() => {
            if (movementsLoading && !movementsError) {
                setForceRender(true);
            }
        }, 10000); // 10 seconds

        return () => clearTimeout(timeout);
    }, [movementsLoading, movementsError]);

    // Log the actual query states for debugging
    console.log('Query States Debug:', {
        drivers: { data: !!driversData, loading: driversLoading, error: !!driversError },
        vehicles: { data: !!vehiclesData, loading: vehiclesLoading, error: !!vehiclesError },
        movements: {
            data: !!movementsData,
            loading: movementsLoading,
            error: !!movementsError,
            queryState: {
                isFetching: movementsQuery.isFetching,
                isStale: movementsQuery.isStale,
                status: movementsQuery.status,
                fetchStatus: movementsQuery.fetchStatus
            }
        },
        forceRender
    });

    const isLoading = driversLoading || vehiclesLoading || movementsLoading;
    const hasError = driversError || vehiclesError || movementsError;

    // Process data safely
    const drivers = driversData?.data || [];
    const vehicles = vehiclesData?.data || [];
    const movements = movementsData?.data || [];

    console.log('Operations Dashboard Data:', {
        drivers: drivers.length,
        vehicles: vehicles.length,
        movements: movements.length,
        totalMovements: movements.flatMap(job => job.movements || []).length,
        hasError: hasError ? true : false,
        isLoading,
        forceRender,
        errors: { driversError, vehiclesError, movementsError },
        movementsData: movementsData ? 'loaded' : 'null',
        driversData: driversData ? 'loaded' : 'null',
        vehiclesData: vehiclesData ? 'loaded' : 'null',
        rawMovementsData: movementsData,
        // Debug movement assignments
        movementDetails: movements.slice(0, 3).map(job => ({
            jobId: job.id,
            movements: (job.movements || []).slice(0, 2).map(movement => ({
                id: movement.id,
                driver: movement.driver,
                vehicle: movement.vehicle,
                status: movement.status,
                hasDriver: movement.driver && movement.driver.length > 0,
                hasVehicle: movement.vehicle && movement.vehicle.length > 0
            }))
        }))
    });

    // Calculate metrics even with empty data
    let metrics = null;
    let chartData = null;

    if (mounted) {
        try {
            metrics = calculateOperationsMetrics(drivers, vehicles, movements);
            chartData = generateOperationsChartData(drivers, vehicles, movements);
            console.log('Operations metrics calculated successfully:', {
                metrics: metrics ? 'success' : 'null',
                chartData: chartData ? 'success' : 'null'
            });
        } catch (error) {
            // Continue rendering with null metrics
        }
    }

    if (!mounted) {
        return <OperationsDashboardSkeleton />;
    }

    if (hasError) {
        return (
            <Alert className="m-4">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                    Failed to load operations data. Please try refreshing the page.
                    {process.env.NODE_ENV === 'development' && (
                        <div className="mt-2">
                            <p className="text-xs font-semibold">Debug Info:</p>
                            <pre className="text-xs">{JSON.stringify({ driversError, vehiclesError, movementsError }, null, 2)}</pre>
                        </div>
                    )}
                </AlertDescription>
            </Alert>
        );
    }

    // Add timeout override for stuck loading state
    const isStuckLoading = movementsLoading && movementsQuery.status === 'success';
    const shouldShowLoading = isLoading && !isStuckLoading && !forceRender;

    if (shouldShowLoading) {
        console.log('Operations Dashboard Loading State:', {
            driversLoading,
            vehiclesLoading,
            movementsLoading,
            mounted,
            forceRender,
            isStuckLoading,
            movementsQueryStatus: movementsQuery.status,
            movementsQueryFetchStatus: movementsQuery.fetchStatus
        });
        return <OperationsDashboardSkeleton />;
    }

    // Show partially loaded state if only some data is missing
    if (drivers.length === 0 && vehicles.length === 0 && movements.length === 0) {
        return (
            <Alert className="m-4">
                <AlertDescription>
                    No operational data found. Add drivers, vehicles, and bookings to see operations metrics.
                    {process.env.NODE_ENV === 'development' && (
                        <div className="mt-2">
                            <p className="text-xs">Data status: Drivers: {drivers.length}, Vehicles: {vehicles.length}, Movements: {movements.length}</p>
                            <p className="text-xs">Loading states: D:{driversLoading}, V:{vehiclesLoading}, M:{movementsLoading}</p>
                            <p className="text-xs">Force render: {forceRender.toString()}</p>
                        </div>
                    )}
                </AlertDescription>
            </Alert>
        );
    }

    return (
        <div className="space-y-6">
            {/* Key Operations Metrics */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    title="Active Drivers"
                    value={`${metrics?.activeDrivers || 0} / ${metrics?.totalDrivers || 0}`}
                    change={{ value: 5.2, period: "this week" }}
                    icon={Users}
                    color="blue"
                />
                <StatCard
                    title="Available Drivers"
                    value={metrics?.availableDrivers?.toString() || "0"}
                    change={{ value: -2.1, period: "today" }}
                    icon={CheckCircle}
                    color="green"
                />
                <StatCard
                    title="Active Vehicles"
                    value={`${metrics?.activeVehicles || 0} / ${metrics?.totalVehicles || 0}`}
                    change={{ value: 3.4, period: "this week" }}
                    icon={Car}
                    color="purple"
                />
                <StatCard
                    title="Available Vehicles"
                    value={metrics?.availableVehicles?.toString() || "0"}
                    change={{ value: 1.8, period: "today" }}
                    icon={MapPin}
                    color="yellow"
                />
            </div>

            {/* Secondary Metrics */}
            <div className="grid gap-4 md:grid-cols-3">
                <StatCard
                    title="Driver Utilization"
                    value={`${(metrics?.driverUtilization || 0).toFixed(1)}%`}
                    change={{ value: 4.2, period: "this week" }}
                    icon={TrendingUp}
                    color="green"
                />
                <StatCard
                    title="Vehicle Utilization"
                    value={`${(metrics?.vehicleUtilization || 0).toFixed(1)}%`}
                    change={{ value: 2.8, period: "this week" }}
                    icon={TrendingUp}
                    color="blue"
                />
                <StatCard
                    title="Unassigned Jobs"
                    value={metrics?.unassignedMovements?.toString() || "0"}
                    icon={AlertTriangle}
                    color="red"
                />
            </div>

            {/* Allocation Alerts */}
            {(metrics?.unassignedMovements || 0) > 0 && (
                <Alert className="border-orange-200 bg-orange-50">
                    <AlertTriangle className="h-4 w-4 text-orange-600" />
                    <AlertDescription className="text-orange-800">
                        <strong>Allocation Alert:</strong> {metrics?.unassignedMovements} jobs need driver/vehicle assignment for today.
                        <a href="/tms/operations" className="ml-2 underline hover:no-underline">
                            View Operations Dashboard →
                        </a>
                    </AlertDescription>
                </Alert>
            )}

            {/* Charts Row 1 */}
            <div className="grid gap-4 lg:grid-cols-2">
                <CustomLineChart
                    title="Driver Activity Over Time"
                    data={chartData?.driverActivityOverTime || []}
                    xDataKey="period"
                    yDataKey="active"
                    color="hsl(var(--chart-1))"
                />
                <CustomBarChart
                    title="Weekly Job Distribution"
                    data={chartData?.weeklyJobDistribution || []}
                    xDataKey="day"
                    yDataKey="jobs"
                    color="hsl(var(--chart-2))"
                />
            </div>

            {/* Charts Row 2 */}
            <div className="grid gap-4 lg:grid-cols-2">
                <CustomPieChart
                    title="Vehicle Status Breakdown"
                    data={chartData?.vehicleUsageBreakdown || []}
                    dataKey="count"
                    nameKey="status"
                />
                <CustomPieChart
                    title="Job Status Distribution"
                    data={chartData?.movementStatusBreakdown || []}
                    dataKey="count"
                    nameKey="status"
                />
            </div>

            {/* Operational Tables */}
            <div className="grid gap-4 lg:grid-cols-2">
                {/* Driver Status */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Users className="h-5 w-5 text-blue-500" />
                            Driver Status Overview
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {drivers.slice(0, 5).map((driver, index) => {
                                const isActive = driver.status === 'Active' ||
                                    driver.isActive === true ||
                                    driver.status === true ||
                                    (!driver.status && driver.isActive !== false);
                                const statusText = isActive ? 'Active' : 'Inactive';
                                const currentJob = driver.currentJobId || driver.jobId || driver.assignedJobId;
                                const driverName = `${driver.firstName || ''} ${driver.lastName || ''}`.trim() ||
                                    driver.name ||
                                    `Driver ${driver.id}`;

                                return (
                                    <div key={driver.id || index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                                        <div>
                                            <p className="text-sm font-medium">{driverName}</p>
                                            <p className="text-xs text-gray-500">{driver.licenseNumber || driver.license || 'License N/A'}</p>
                                        </div>
                                        <div className="text-right">
                                            <div className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                                                }`}>
                                                {statusText}
                                            </div>
                                            {currentJob && (
                                                <p className="text-xs text-blue-600 mt-1">On Job #{currentJob}</p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                            {drivers.length === 0 && (
                                <p className="text-sm text-gray-500 text-center py-4">No drivers found</p>
                            )}
                            {drivers.length > 5 && (
                                <div className="text-center pt-2">
                                    <a href="/tms/drivers" className="text-sm text-blue-600 hover:underline">
                                        View all {drivers.length} drivers →
                                    </a>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Vehicle Status */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Car className="h-5 w-5 text-purple-500" />
                            Vehicle Status Overview
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-2">
                            {vehicles.slice(0, 5).map((vehicle, index) => {
                                const isActive = vehicle.status === 'Active' ||
                                    vehicle.isActive === true ||
                                    vehicle.status === true ||
                                    (!vehicle.status && vehicle.isActive !== false);
                                const isMaintenance = vehicle.status === 'Maintenance';
                                let statusText = 'Inactive';
                                let statusColor = 'bg-gray-100 text-gray-800';

                                if (isActive) {
                                    statusText = 'Active';
                                    statusColor = 'bg-green-100 text-green-800';
                                } else if (isMaintenance) {
                                    statusText = 'Maintenance';
                                    statusColor = 'bg-yellow-100 text-yellow-800';
                                }

                                const currentJob = vehicle.currentJobId || vehicle.jobId || vehicle.assignedJobId;
                                const vehicleName = vehicle.registration ||
                                    vehicle.registrationNumber ||
                                    `Vehicle ${vehicle.id}`;
                                const vehicleModel = `${vehicle.make || ''} ${vehicle.model || ''}`.trim() || 'Unknown Model';

                                return (
                                    <div key={vehicle.id || index} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                                        <div>
                                            <p className="text-sm font-medium">{vehicleName}</p>
                                            <p className="text-xs text-gray-500">{vehicleModel}</p>
                                        </div>
                                        <div className="text-right">
                                            <div className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${statusColor}`}>
                                                {statusText}
                                            </div>
                                            {currentJob && (
                                                <p className="text-xs text-blue-600 mt-1">On Job #{currentJob}</p>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                            {vehicles.length === 0 && (
                                <p className="text-sm text-gray-500 text-center py-4">No vehicles found</p>
                            )}
                            {vehicles.length > 5 && (
                                <div className="text-center pt-2">
                                    <a href="/tms/vehicles" className="text-sm text-blue-600 hover:underline">
                                        View all {vehicles.length} vehicles →
                                    </a>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Today's Jobs */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5 text-green-500" />
                        Today's Job Assignments
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {movements.slice(0, 8).flatMap(job =>
                            (job.movements || []).slice(0, 8 - movements.indexOf(job))
                        ).map((movement, index) => {
                            const hasDriver = movement.driver && movement.driver.length > 0;
                            const hasVehicle = movement.vehicle && movement.vehicle.length > 0;
                            const isFullyAssigned = hasDriver && hasVehicle;

                            const driverName = hasDriver ?
                                (movement.driver[0]?.firstName && movement.driver[0]?.lastName ?
                                    `${movement.driver[0].firstName} ${movement.driver[0].lastName}` :
                                    movement.driver[0]?.id || 'Unknown Driver') :
                                'No Driver';

                            const vehicleName = hasVehicle ?
                                (movement.vehicle[0]?.registrationNumber ||
                                    movement.vehicle[0]?.registration ||
                                    movement.vehicle[0]?.id || 'Unknown Vehicle') :
                                'No Vehicle';

                            return (
                                <div key={movement.id || index} className={`flex justify-between items-center p-3 rounded-lg border ${isFullyAssigned ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
                                    }`}>
                                    <div>
                                        <p className="text-sm font-medium">Job #{movement.jobId || movement.id}</p>
                                        <p className="text-xs text-gray-500">
                                            {movement.pickup || 'Unknown Pickup'} → {movement.destination || 'Unknown Destination'}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {movement.dateTime ? (() => {
                                                const date = movement.dateTime instanceof Date ?
                                                    movement.dateTime :
                                                    new Date(movement.dateTime);
                                                return date.toLocaleTimeString();
                                            })() : 'Time TBD'}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <div className="flex flex-col gap-1">
                                            {hasDriver ? (
                                                <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                                                    Driver: {driverName}
                                                </span>
                                            ) : (
                                                <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded">
                                                    No Driver
                                                </span>
                                            )}
                                            {hasVehicle ? (
                                                <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                                                    Vehicle: {vehicleName}
                                                </span>
                                            ) : (
                                                <span className="text-xs bg-red-100 text-red-800 px-2 py-1 rounded">
                                                    No Vehicle
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        {movements.length === 0 && (
                            <p className="text-sm text-gray-500 text-center py-4">No jobs scheduled for today</p>
                        )}
                        {movements.flatMap(job => job.movements || []).length > 8 && (
                            <div className="text-center pt-2">
                                <a href="/tms/operations" className="text-sm text-blue-600 hover:underline">
                                    View all {movements.flatMap(job => job.movements || []).length} jobs →
                                </a>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

function OperationsDashboardSkeleton() {
    return (
        <div className="space-y-6">
            {/* Key Metrics Skeleton */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-8 w-8 rounded-full" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-8 w-20 mb-2" />
                            <Skeleton className="h-3 w-16" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Secondary Metrics Skeleton */}
            <div className="grid gap-4 md:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <Skeleton className="h-4 w-24" />
                            <Skeleton className="h-8 w-8 rounded-full" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-8 w-20" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Charts Skeleton */}
            <div className="grid gap-4 lg:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader>
                            <Skeleton className="h-6 w-40" />
                        </CardHeader>
                        <CardContent>
                            <Skeleton className="h-[300px] w-full" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Tables Skeleton */}
            <div className="grid gap-4 lg:grid-cols-2">
                {Array.from({ length: 2 }).map((_, i) => (
                    <Card key={i}>
                        <CardHeader>
                            <Skeleton className="h-6 w-40" />
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {Array.from({ length: 5 }).map((_, j) => (
                                    <Skeleton key={j} className="h-16 w-full" />
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Job assignments skeleton */}
            <Card>
                <CardHeader>
                    <Skeleton className="h-6 w-40" />
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        {Array.from({ length: 5 }).map((_, i) => (
                            <Skeleton key={i} className="h-20 w-full" />
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
} 