"use client";
import { CirclePlus } from "lucide-react";
import { useEffect, useState, useCallback, useMemo } from "react";
import { VehicleComboBox } from "~/components/features/shared/AssignVehicleComboBox";
import { SharedDialog } from "~/components/features/shared/dialog-box";
import { DriverComboBox } from "~/components/features/shared/DriverComboBox";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Badge } from "~/components/ui/badge";
import { Skeleton } from "~/components/ui/skeleton";
import type { Movement } from "~/types/entities/movements";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "~/components/ui/tooltip";
import {
  useAssignDriver,
  useUnassignDriver,
  useAssignVehicle,
  useUnassignVehicle,
} from "~/hooks/queries/use-movements";
import type { Driver } from "~/types/entities/drivers";
import type { Vehicle } from "~/types/entities/vehicles";

interface Props {
  movementId: number;
  selectedVehicle: Vehicle | null;
  selectedDriver: Driver | null;
  onAssignVehicle: (movementId: number, vehicle: Vehicle | null) => void;
  onAssignDriver: (movementId: number, driver: Driver | null) => void;
  onMovementUpdate: (movementId: number, newStatus: string, updatedMovement: Movement) => void;
  loading?: boolean;
  movementStatus: string;
}

export default function AssignableMovementSection({
  movementId,
  selectedVehicle,
  selectedDriver,
  onAssignVehicle,
  onAssignDriver,
  onMovementUpdate,
  loading = false,
  movementStatus
}: Props) {
  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [driverModalOpen, setDriverModalOpen] = useState(false);

  // Temp states for Vehicle & Driver
  const [tempVehicle, setTempVehicle] = useState<Vehicle | null>(selectedVehicle);
  const [tempDriver, setTempDriver] = useState<Driver | null>(selectedDriver);

  // Add local state to prevent flashing
  const [localVehicle, setLocalVehicle] = useState<Vehicle | null>(selectedVehicle);
  const [localDriver, setLocalDriver] = useState<Driver | null>(selectedDriver);
  const [localStatus, setLocalStatus] = useState<string>(movementStatus);

  // Separate mutation hooks for each operation
  const assignDriverMutation = useAssignDriver();
  const unassignDriverMutation = useUnassignDriver();
  const assignVehicleMutation = useAssignVehicle();
  const unassignVehicleMutation = useUnassignVehicle();

  // Check if any mutation is pending
  const isAnyMutationPending = useMemo(() =>
    assignDriverMutation.isPending ||
    unassignDriverMutation.isPending ||
    assignVehicleMutation.isPending ||
    unassignVehicleMutation.isPending,
    [assignDriverMutation.isPending, unassignDriverMutation.isPending, assignVehicleMutation.isPending, unassignVehicleMutation.isPending]
  );

  // Sync local state with props, but only when not mutating
  useEffect(() => {
    if (!isAnyMutationPending) {
      setLocalVehicle(selectedVehicle);
      setLocalDriver(selectedDriver);
      setLocalStatus(movementStatus);
    }
  }, [selectedVehicle, selectedDriver, movementStatus, isAnyMutationPending]);

  // Update temp states when selected values change
  useEffect(() => {
    setTempVehicle(selectedVehicle);
  }, [selectedVehicle]);

  useEffect(() => {
    setTempDriver(selectedDriver);
  }, [selectedDriver]);

  const handleVehicleSubmit = useCallback(() => {
    if (tempVehicle) {
      // Optimistically update local state immediately
      setLocalVehicle(tempVehicle);

      // Assigning a vehicle - status won't change since only driver affects status
      assignVehicleMutation.mutate(
        {
          movementId,
          vehicleId: tempVehicle.id,
        },
        {
          onSuccess: ({ newStatus, updatedMovement }) => {
            // Update parent component
            onAssignVehicle(movementId, tempVehicle);
            onMovementUpdate(movementId, newStatus, updatedMovement);

            // Update local state with server response
            setLocalVehicle(tempVehicle);
            setLocalStatus(newStatus);
          },
          onError: () => {
            // Revert both optimistic and temp updates on error
            setLocalVehicle(selectedVehicle);
            setTempVehicle(selectedVehicle);
          }
        }
      );
    } else {
      // Optimistically update local state immediately
      setLocalVehicle(null);

      // Unassigning a vehicle - status won't change since only driver affects status
      unassignVehicleMutation.mutate(
        {
          movementId,
        },
        {
          onSuccess: ({ newStatus, updatedMovement }) => {
            // Update parent component
            onAssignVehicle(movementId, null);
            onMovementUpdate(movementId, newStatus, updatedMovement);

            // Update local state with server response
            setLocalVehicle(null);
            setLocalStatus(newStatus);
          },
          onError: () => {
            // Revert both optimistic and temp updates on error
            setLocalVehicle(selectedVehicle);
            setTempVehicle(selectedVehicle);
          }
        }
      );
    }

    setVehicleModalOpen(false);
  }, [tempVehicle, movementId, assignVehicleMutation, unassignVehicleMutation, onAssignVehicle, onMovementUpdate, selectedVehicle]);

  const handleDriverSubmit = useCallback(() => {
    if (tempDriver) {
      // Optimistically update local state immediately
      setLocalDriver(tempDriver);
      setLocalStatus('Assigned');

      // Assigning a driver - status will change to 'Assigned'
      assignDriverMutation.mutate(
        {
          movementId,
          driverId: tempDriver.id,
        },
        {
          onSuccess: ({ newStatus, updatedMovement }) => {
            // Update parent component
            onAssignDriver(movementId, tempDriver);
            onMovementUpdate(movementId, newStatus, updatedMovement);

            // Update local state with server response
            setLocalDriver(tempDriver);
            setLocalStatus(newStatus);
          },
          onError: () => {
            // Revert both optimistic and temp updates on error
            setLocalDriver(selectedDriver);
            setLocalStatus(selectedDriver ? 'Assigned' : 'Unassigned');
            setTempDriver(selectedDriver);
          }
        }
      );
    } else {
      // Optimistically update local state immediately
      setLocalDriver(null);
      setLocalStatus('Unassigned');

      // Unassigning a driver - status will change to 'Unassigned'
      unassignDriverMutation.mutate(
        {
          movementId,
        },
        {
          onSuccess: ({ newStatus, updatedMovement }) => {
            // Update parent component
            onAssignDriver(movementId, null);
            onMovementUpdate(movementId, newStatus, updatedMovement);

            // Update local state with server response
            setLocalDriver(null);
            setLocalStatus(newStatus);
          },
          onError: () => {
            // Revert both optimistic and temp updates on error
            setLocalDriver(selectedDriver);
            setLocalStatus(selectedDriver ? 'Assigned' : 'Unassigned');
            setTempDriver(selectedDriver);
          }
        }
      );
    }

    setDriverModalOpen(false);
  }, [tempDriver, movementId, assignDriverMutation, unassignDriverMutation, onAssignDriver, onMovementUpdate, selectedDriver]);

  // Use local state for rendering to prevent flashing
  const displayVehicle = localVehicle;
  const displayDriver = localDriver;
  const displayStatus = localStatus;

  return (
    <div className="mt-10">
      <div className="space-y-6">
        <div className="space-y-4">
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50 hover:bg-gray-50">
                  {["Vehicle", "Registration Number", "Driver", "Status"].map((label, i) => (
                    <TableHead
                      key={i}
                      className={`bg-slate-100 font-semibold text-gray-600 ${i < 3 ? "border-r" : ""}`}
                    >
                      {label}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>

              <TableBody className="bg-white">
                <TableRow className="hover:bg-gray-50">
                  {/* Vehicle */}
                  <TableCell className="w-[20%] border-r py-6 font-medium">
                    {loading ? (
                      <Skeleton className="h-10 w-10 rounded-full mx-auto" />
                    ) : displayVehicle ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div
                            className="inline-flex cursor-pointer items-center gap-2"
                            onClick={() => {
                              setTempVehicle(displayVehicle);
                              setVehicleModalOpen(true);
                            }}
                          >
                            <Avatar>
                              <AvatarFallback className="bg-gray-200">
                                {displayVehicle.nickname?.[0] ?? "V"}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>{displayVehicle.nickname}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <div
                        className="flex cursor-pointer items-center gap-2 text-[#3B82F6]"
                        onClick={() => {
                          setTempVehicle(null);
                          setVehicleModalOpen(true);
                        }}
                      >
                        <CirclePlus /> Allocate Vehicle
                      </div>
                    )}
                  </TableCell>

                  {/* Registration Number */}
                  <TableCell className="w-[20%] border-r py-6 text-center">
                    {loading ? <Skeleton className="h-4 w-24 mx-auto" /> : displayVehicle?.registrationNumber || "-"}
                  </TableCell>

                  {/* Driver */}
                  <TableCell className="w-[20%] border-r py-6 text-center">
                    {loading ? (
                      <Skeleton className="h-10 w-10 rounded-full mx-auto" />
                    ) : displayDriver ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div
                            className="inline-flex cursor-pointer items-center gap-2"
                            onClick={() => {
                              setTempDriver(displayDriver);
                              setDriverModalOpen(true);
                            }}
                          >
                            <Avatar>
                              <AvatarFallback className="bg-gray-200">
                                {displayDriver.firstName?.[0] ?? "D"}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>{displayDriver.firstName}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <div
                        className="flex cursor-pointer items-center gap-2 text-[#3B82F6]"
                        onClick={() => {
                          setTempDriver(null);
                          setDriverModalOpen(true);
                        }}
                      >
                        <CirclePlus /> Allocate Driver
                      </div>
                    )}
                  </TableCell>

                  {/* Movement Status - Now only reflects driver assignment */}
                  <TableCell className="w-[20%] py-6 text-center font-medium">
                    {loading ? (
                      <Skeleton className="h-6 w-24 mx-auto rounded-md" />
                    ) : (
                      <Badge variant={displayStatus === 'Assigned' ? 'default' : 'secondary'}>
                        {displayStatus}
                      </Badge>
                    )}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </div>
      </div>

      {/* Vehicle Modal */}
      <SharedDialog
        title="Allocate Vehicle"
        open={vehicleModalOpen}
        onOpenChange={setVehicleModalOpen}
        onSubmit={handleVehicleSubmit}
        submitLabel="Save Vehicle"
        loading={isAnyMutationPending}
      >
        <div className="pt-4">
          <VehicleComboBox
            value={tempVehicle}
            onChange={(vehicle) => {
              setTempVehicle(vehicle);
            }}
            movementId={movementId}
            placeholder="Select a vehicle"
          />
        </div>
      </SharedDialog>

      {/* Driver Modal */}
      <SharedDialog
        title="Allocate Driver"
        open={driverModalOpen}
        onOpenChange={setDriverModalOpen}
        onSubmit={handleDriverSubmit}
        submitLabel="Save Driver"
        loading={isAnyMutationPending}
      >
        <div className="pt-4">
          <DriverComboBox
            value={tempDriver}
            onChange={(driver) => {
              setTempDriver(driver);
            }}
            movementId={movementId}
            placeholder="Select a driver"
          />
        </div>
      </SharedDialog>
    </div>
  );
}