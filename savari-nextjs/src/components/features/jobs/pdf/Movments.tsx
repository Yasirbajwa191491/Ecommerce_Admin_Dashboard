"use client";

import { useState } from "react";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "~/components/ui/table";
import type { VehicleType } from "~/hooks/queries/use-vehicle-types";
import { formatMoney, fromCents } from "~/lib/utils/financial";
import type { MovementInput } from "~/lib/validations/jobs";

type SortConfig = {
    key: keyof MovementInput;
    direction: "asc" | "desc";
};

type MovementDetailsTableProps = {
    movements: MovementInput[];
    vehicleTypes: VehicleType[];
    currencySign?: string;
};

export default function MovementDetailsTable({ movements, vehicleTypes, currencySign }: MovementDetailsTableProps) {
    const [sortConfig, setSortConfig] = useState<SortConfig>({
        key: "vehicleTypeId",
        direction: "asc",
    });

    const currency = currencySign || '£';

    const requestSort = (key: keyof MovementInput) => {
        let direction: "asc" | "desc" = "asc";
        if (sortConfig.key === key && sortConfig.direction === "asc") {
            direction = "desc";
        }
        setSortConfig({ key, direction });
    };

    // Calculate totals
    const totals = movements.reduce((acc, movement) => {
        acc.totalPrice += movement.totalPrice || 0;
        acc.totalVat += movement.totalVatPrice || 0;
        acc.subtotal += movement.price || 0;
        return acc;
    }, { totalPrice: 0, totalVat: 0, subtotal: 0 });

    return (
        <div className="space-y-4 page-break-inside-avoid pricing-container">
            {movements.map((movement, index) => (
                <div key={`movement-${index}`} className="space-y-2 page-break-inside-avoid movement-pricing-item">

                    {/* Desktop Table View */}
                    <div className="hidden md:block bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm pricing-table-container">
                        <Table className="table-auto">
                            <TableHeader className="table-header-group">
                                <TableRow className="bg-slate-50 border-b border-slate-200">
                                    <TableHead className="text-slate-700 font-semibold py-2 border-r border-slate-200 text-xs">
                                        Vehicle Type
                                    </TableHead>
                                    <TableHead className="text-slate-700 font-semibold py-2 border-r border-slate-200 text-xs">
                                        Subtotal ({currency})
                                    </TableHead>
                                    <TableHead className="text-slate-700 font-semibold py-2 border-r border-slate-200 text-xs">
                                        VAT Rate
                                    </TableHead>
                                    <TableHead className="text-slate-700 font-semibold py-2 border-r border-slate-200 text-xs">
                                        VAT Amount ({currency})
                                    </TableHead>
                                    <TableHead className="text-slate-700 font-semibold py-2 text-xs">
                                        Total ({currency})
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableRow className="hover:bg-slate-25 border-b border-slate-100 table-row-avoid-break">
                                    <TableCell className="font-medium text-slate-700 py-2 border-r border-slate-200 text-xs">
                                        {vehicleTypes.find(vt => vt.id === movement?.vehicleTypeId)?.name || 'Not specified'}
                                    </TableCell>
                                    <TableCell className="text-slate-600 py-2 border-r border-slate-200 font-medium text-xs">
                                        {formatMoney(movement.price)}
                                    </TableCell>
                                    <TableCell className="text-slate-600 py-2 border-r border-slate-200 text-xs">
                                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                                            {(() => {
                                                switch (movement.vat) {
                                                    case "20":
                                                        return "20%";
                                                    case "5":
                                                        return "5%";
                                                    case "exempt":
                                                        return "Exempt";
                                                    case "no":
                                                        return "No VAT";
                                                    case "goodsIncome":
                                                        return "Zero Rated EC Goods";
                                                    case "service":
                                                        return "Zero Rated EC Services";
                                                    case "income":
                                                        return "Zero Rated Income";
                                                    default:
                                                        return movement.vat || "No VAT";
                                                }
                                            })()}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-slate-600 py-2 border-r border-slate-200 font-medium text-xs">
                                        {/* {formatMoney(movement.totalVatPrice)} */}
                                        {formatMoney(fromCents(movement.totalVatPrice))}

                                    </TableCell>
                                    <TableCell className="text-slate-900 py-2 font-bold text-xs">
                                        {formatMoney(movement.totalPrice)}
                                    </TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="md:hidden bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
                            <h4 className="text-sm font-semibold text-slate-900 flex items-center">
                                <span className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 text-xs font-bold mr-3">
                                    🚗
                                </span>
                                {vehicleTypes.find(vt => vt.id === movement?.vehicleTypeId)?.name || 'Not specified'}
                            </h4>
                        </div>
                        <div className="p-4 space-y-3">
                            <div className="flex justify-between items-center py-2 border-b border-slate-100">
                                <span className="text-xs font-medium text-slate-600 uppercase tracking-wide">Subtotal</span>
                                <span className="text-sm font-semibold text-slate-900">{formatMoney(movement.price)}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-slate-100">
                                <span className="text-xs font-medium text-slate-600 uppercase tracking-wide">VAT</span>
                                <div className="text-right">
                                    <div className="text-xs text-slate-500 mb-1">
                                        {(() => {
                                            switch (movement.vat) {
                                                case "20":
                                                    return "20%";
                                                case "5":
                                                    return "5%";
                                                case "exempt":
                                                    return "Exempt";
                                                case "no":
                                                    return "No VAT";
                                                case "goodsIncome":
                                                    return "Zero Rated EC Goods";
                                                case "service":
                                                    return "Zero Rated EC Services";
                                                case "income":
                                                    return "Zero Rated Income";
                                                default:
                                                    return movement.vat || "No VAT";
                                            }
                                        })()}
                                    </div>

                                    <div className="text-sm font-semibold text-slate-900">{formatMoney(fromCents(movement.totalVatPrice))}</div>
                                    {/* <div className="text-sm font-semibold text-slate-900">{formatMoney(movement.totalVatPrice)}</div> */}
                                </div>
                            </div>
                            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-bold text-emerald-900 uppercase tracking-wide">Total</span>
                                    <span className="text-lg font-bold text-emerald-600">{formatMoney(movement.totalPrice)}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            ))}

            {/* Summary Section */}
            {movements.length > 1 && (
                <div className="bg-gradient-to-r from-slate-50 to-slate-100 border border-slate-200 rounded-lg p-4 page-break-inside-avoid pricing-summary mt-6">
                    <div className="flex items-center mb-4">
                        <div className="w-5 h-5 bg-slate-600 rounded flex items-center justify-center mr-2">
                            <span className="text-white text-xs font-bold">Σ</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900">Total Summary</h4>
                    </div>

                    {/* Desktop Grid */}
                    <div className="hidden md:grid grid-cols-3 gap-4">
                        <div className="text-center">
                            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">
                                Subtotal
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                                {currency}{formatMoney(totals.subtotal)}
                            </div>
                        </div>
                        <div className="text-center">
                            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">
                                Total VAT
                            </div>
                            <div className="text-sm font-bold text-slate-900">
                                {currency}{formatMoney(fromCents(totals.totalVat))}
                            </div>
                        </div>
                        <div className="text-center">
                            <div className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-1">
                                Grand Total
                            </div>
                            <div className="text-base font-bold text-emerald-600">
                                {currency}{formatMoney(totals.totalPrice)}
                            </div>
                        </div>
                    </div>

                    {/* Mobile Stack */}
                    <div className="md:hidden space-y-3">
                        <div className="flex justify-between items-center py-2 border-b border-slate-300">
                            <span className="text-xs font-medium text-slate-600 uppercase tracking-wide">Subtotal</span>
                            <span className="text-sm font-bold text-slate-900">{currency}{formatMoney(totals.subtotal)}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b border-slate-300">
                            <span className="text-xs font-medium text-slate-600 uppercase tracking-wide">Total VAT</span>
                            <span className="text-sm font-bold text-slate-900">{currency}{formatMoney(totals.totalVat)}</span>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 mt-4">
                            <div className="flex justify-between items-center">
                                <span className="text-sm font-bold text-emerald-900 uppercase tracking-wide">Grand Total</span>
                                <span className="text-lg font-bold text-emerald-600">{currency}{formatMoney(totals.totalPrice)}</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}