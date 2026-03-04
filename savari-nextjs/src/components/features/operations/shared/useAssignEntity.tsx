import { useState } from "react";
import { useUnassignMovement } from "~/hooks/queries/use-operations";

export function useAssignEntity() {
    const [driverDataMap, setDriverDataMap] = useState<Record<number, any>>({});
    const [vehicleDataMap, setVehicleDataMap] = useState<Record<number, any>>({});
    // Track which movements have been manually unassigned to prevent re-initialization
    const [manuallyUnassigned, setManuallyUnassigned] = useState<{
        drivers: Set<number>;
        vehicles: Set<number>;
    }>({
        drivers: new Set(),
        vehicles: new Set(),
    });

    // 2. Instantiate the mutation hook
    const unassignMutation = useUnassignMovement();

    const setDriverData = (id: number, data: any) => {
        const oldData = driverDataMap[id];

        // Check if a driver is being unassigned
        if (oldData && !data) {
            // Mark as manually unassigned
            setManuallyUnassigned(prev => ({
                ...prev,
                drivers: new Set([...prev.drivers, id])
            }));

            unassignMutation.mutate({
                movementId: id,
                options: { driverId: oldData.driver },
            });
        }

        // Update local state immediately for a responsive UI
        setDriverDataMap((prev) => ({ ...prev, [id]: data }));
    };

    const setVehicleData = (id: number, data: any) => {
        const oldData = vehicleDataMap[id];

        // Check if a vehicle is being unassigned
        if (oldData && !data) {
            // Mark as manually unassigned
            setManuallyUnassigned(prev => ({
                ...prev,
                vehicles: new Set([...prev.vehicles, id])
            }));

            unassignMutation.mutate({
                movementId: id,
                options: { vehicleId: oldData.vehicle }, // Passing vehicleId
            });
        }

        // Update local state immediately for a responsive UI
        setVehicleDataMap((prev) => ({ ...prev, [id]: data }));
    };

    const resetAll = () => {
        setDriverDataMap({});
        setVehicleDataMap({});
        setManuallyUnassigned({
            drivers: new Set(),
            vehicles: new Set(),
        });
    };

    return {
        // You can optionally expose the mutation's loading state to the UI
        isUnassigning: unassignMutation.isPending,
        getDriverData: (id: number) => driverDataMap[id] || null,
        setDriverData,
        getVehicleData: (id: number) => vehicleDataMap[id] || null,
        setVehicleData,
        resetAll,
        // Expose the manually unassigned state for the useEffect
        manuallyUnassigned,
    };
}