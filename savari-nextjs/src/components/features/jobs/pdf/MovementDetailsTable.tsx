"use client";

import { Calendar, Clock, Users } from "lucide-react";
import React from "react";
import { DateDisplayShort, TimeDisplay } from "~/components/ui/date-display";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import CollectionIcon from '~/icons/CollectionIcon';
import StopIcon from '~/icons/StopIcon';
import type { AddressInput } from "~/lib/validations/jobs";

interface MovementDetailsTableProps {
    collection: AddressInput | null;
    destination: AddressInput | null;
    stops: AddressInput[];
    returnCollection: AddressInput | null;
    returnDestination: AddressInput | null;
    returnStops: AddressInput[];
    isVehicleToStay?: boolean;
    operatorTimeZone?: string;
    timeZone?: string; // Legacy prop
}

export default function MovementDetailsTable({
    collection,
    destination,
    stops,
    returnCollection,
    returnDestination,
    returnStops,
    operatorTimeZone,
    timeZone,
    isVehicleToStay = false
}: MovementDetailsTableProps) {
    const timezone = operatorTimeZone || timeZone || "UTC";

    const transformToUIMovements = (
        collection: AddressInput | null,
        destination: AddressInput | null,
        stops: AddressInput[],
        isReturn: boolean
    ) => {
        const movements = [];

        const formatAddress = (address: AddressInput) => {
            return `${address.name}, ${address.country}`;
        };

        if (collection) {
            movements.push({
                id: `${isReturn ? 'return-' : ''}collection-1`,
                icon: <CollectionIcon />,
                address: formatAddress(collection),
                arrival: {
                    position: isReturn ? 'Collection-Arr' : 'Collection-Arr',
                    time: collection.arrivalDate,
                    passengers: collection.passengers || 0,
                },
                departure: {
                    position: isReturn ? 'Collection-Dep' : 'Collection-Dep',
                    time: collection.departureDate,
                    passengers: collection.passengers || 0,
                },
                isStop: false,
                showPassengers: true,
                isReturn
            });
        }

        stops.forEach((stop, index) => {
            movements.push({
                id: `${isReturn ? 'return-' : ''}stop-${index + 1}`,
                icon: <StopIcon />,
                address: formatAddress(stop),
                arrival: {
                    position: isReturn ? `Stop-Arr-${index + 1}` : `Stop-Arr-${index + 1}`,
                    time: stop.arrivalDate,
                    passengers: stop.passengers || 0,
                },
                departure: {
                    position: isReturn ? `Stop-Dep-${index + 1}` : `Stop-Dep-${index + 1}`,
                    time: stop.departureDate,
                    passengers: stop.passengers || 0,
                },
                isStop: true,
                showPassengers: true,
                isReturn
            });
        });

        if (destination) {
            movements.push({
                id: `${isReturn ? 'return-' : ''}destination-1`,
                icon: <CollectionIcon />,
                address: formatAddress(destination),
                arrival: {
                    position: isReturn ? 'Destination-Arr' : 'Destination-Arr',
                    time: destination.arrivalDate,
                    passengers: destination.passengers || 0,
                },
                departure: {
                    position: isReturn ? 'Destination-Dep' : 'Destination-Dep',
                    time: destination.departureDate,
                    passengers: destination.passengers || 0,
                },
                isStop: false,
                showPassengers: isReturn, // Only show passengers for return destinations
                isReturn
            });
        }

        return movements;
    };

    const calculateTotalPassengers = (
        collection: AddressInput | null,
        stops: AddressInput[],
        destination: AddressInput | null
    ) => {
        let total = 0;

        if (collection) {
            total += collection.passengers || 0;
        }

        stops.forEach(stop => {
            total += stop.passengers || 0;
        });

        return total;
    };

    const journeyMovements = transformToUIMovements(collection, destination, stops, false);
    const returnJourneyMovements = returnCollection || returnDestination || returnStops.length > 0
        ? transformToUIMovements(returnCollection, returnDestination, returnStops, true)
        : [];

    const renderMovementTable = (movements: any[], isReturn: boolean, title: string) => {
        if (movements.length === 0) return null;

        return (
            <div className="space-y-3 page-break-inside-avoid movement-table-container">
                <div className="flex items-center justify-between mb-3">
                    <div style={{ display: 'flex', alignItems: 'center' }}>
                        <div
                            style={{
                                width: '20px',
                                height: '20px',
                                backgroundColor: '#94a3b8', // Tailwind's slate-400
                                borderRadius: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                marginRight: '8px',
                            }}
                        >
                            <span
                                style={{
                                    color: '#ffffff',
                                    fontSize: '12px',
                                    fontWeight: 'bold',
                                    lineHeight: 1,
                                }}
                            >
                                📍
                            </span>
                        </div>
                        <h4
                            style={{
                                fontSize: '14px',
                                fontWeight: 'bold',
                                color: '#0f172a', // Tailwind's slate-900
                                margin: 0,
                            }}
                        >
                            {title}
                        </h4>
                    </div>

                    {!isReturn && (
                        <div className="flex items-center space-x-4 text-xs">
                            <div className="flex items-center text-slate-600">
                                <span className="font-medium">Vehicle To Stay:</span>
                                <span className="ml-1 font-semibold text-slate-900">
                                    {isVehicleToStay ? 'Yes' : 'No'}
                                </span>
                            </div>
                            <div className="flex items-center text-slate-600">
                                <Users className="w-3 h-3 mr-1" />
                                <span className="font-medium">Total PAX:</span>
                                <span className="ml-1 font-semibold text-slate-900">
                                    {calculateTotalPassengers(collection, stops, destination)}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm table-container">
                    <Table className="w-full table-auto">
                        <TableHeader className="table-header-group">
                            <TableRow className="bg-slate-50 border-b border-slate-200">
                                <TableHead className="w-12 text-slate-700 font-semibold text-center py-2 text-xs">Type</TableHead>
                                <TableHead className="w-32 text-slate-700 font-semibold py-2 text-xs">Position</TableHead>
                                <TableHead className="text-slate-700 font-semibold py-2 text-xs">Address</TableHead>
                                <TableHead className="w-24 text-slate-700 font-semibold py-2 text-xs">Date</TableHead>
                                <TableHead className="w-20 text-slate-700 font-semibold py-2 text-xs">Time</TableHead>
                                <TableHead className="w-16 text-slate-700 font-semibold text-center py-2 text-xs">PAX</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {movements.map((movement, index) => (
                                <React.Fragment key={movement.id}>
                                    <TableRow className="border-b border-slate-100 hover:bg-slate-25 table-row-avoid-break">
                                        <TableCell className="py-2 text-center border-r border-slate-200" rowSpan={2}>
                                            <div className="flex items-center justify-center">
                                                <div className="w-6 h-6 bg-blue-50 rounded-lg flex items-center justify-center">
                                                    {movement.icon}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-1 border-r border-slate-200">
                                            <div className="font-medium text-slate-700 text-xs">
                                                {movement.arrival.position}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-2 border-r border-slate-200" rowSpan={2}>
                                            <div className="text-xs text-slate-600 leading-relaxed max-w-xs break-words">
                                                {movement.address}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-1 border-r border-slate-200">
                                            <div className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3 text-slate-400" />
                                                <DateDisplayShort
                                                    date={movement.arrival.time}
                                                    operatorTimeZone={timezone}
                                                    className="text-xs text-slate-700"
                                                />
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-1 border-r border-slate-200">
                                            <div className="flex items-center gap-1">
                                                <Clock className="w-3 h-3 text-slate-400" />
                                                <TimeDisplay
                                                    date={movement.arrival.time}
                                                    operatorTimeZone={timezone}
                                                    className="text-xs text-slate-700"
                                                />
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-2 text-center border-r border-slate-200" rowSpan={2}>
                                            {movement.showPassengers && (
                                                <div className="flex justify-center items-center gap-1">
                                                    <Users className="w-3 h-3 text-slate-400" />
                                                    <span className="text-xs font-medium text-slate-700">
                                                        {Math.max(0, movement.arrival.passengers || 0)} PAX
                                                    </span>
                                                </div>
                                            )}
                                        </TableCell>
                                    </TableRow>

                                    <TableRow className="border-b border-slate-100 hover:bg-slate-25 table-row-avoid-break">
                                        <TableCell className="py-1 border-r border-slate-200">
                                            <div className="font-medium text-slate-700 text-xs">
                                                {movement.departure.position}
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-1 border-r border-slate-200">
                                            <div className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3 text-slate-400" />
                                                <DateDisplayShort
                                                    date={movement.departure.time}
                                                    operatorTimeZone={timezone}
                                                    className="text-xs text-slate-700"
                                                />
                                            </div>
                                        </TableCell>
                                        <TableCell className="py-1 border-r border-slate-200">
                                            <div className="flex items-center gap-1">
                                                <Clock className="w-3 h-3 text-slate-400" />
                                                <TimeDisplay
                                                    date={movement.departure.time}
                                                    operatorTimeZone={timezone}
                                                    className="text-xs text-slate-700"
                                                />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                </React.Fragment>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-6 movement-details-wrapper">
            {renderMovementTable(journeyMovements, false, "Journey Details")}
            {returnJourneyMovements.length > 0 && (
                <div className="page-break-before">
                    {renderMovementTable(returnJourneyMovements, true, "Return Journey Details")}
                </div>
            )}
        </div>
    );
}