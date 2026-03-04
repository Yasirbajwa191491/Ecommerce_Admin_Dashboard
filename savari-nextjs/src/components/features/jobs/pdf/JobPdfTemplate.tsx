"use client";

import { Check } from "lucide-react";
import { Label } from "~/components/ui/label";
import { type VehicleType } from "~/hooks";
import { useBusiness } from "~/hooks/queries/use-businesses";
import { type JourneyType } from "~/hooks/queries/use-journey-type";
import { type LuggageType } from "~/hooks/queries/use-luggage-types";
import { type VehicleClass } from "~/hooks/queries/use-vehicle-classes";
import JourneyTypeIcon from "~/icons/JourneyTypeIcon";
import XIcon from "~/icons/XIcon";
import type { TransformedJob } from "~/lib/validations/jobs";
import type { SettingsData } from "~/lib/validations/operator-settings";
import { QuotationHeader } from "./JobHeader";
import MovementDetailsTable from "./MovementDetailsTable";
import Movments from "./Movments";

type CustomerDetail = {
    label: string;
    value?: string;
};

const CustomerDetailItem = ({ label, value }: CustomerDetail) => (
    <div className="mb-2">
        <Label className="text-xs font-medium text-slate-500 uppercase tracking-wide">{label}</Label>
        <p className="text-sm font-semibold text-slate-900 mt-1 break-words">{value ?? "-"}</p>
    </div>
);

const InfoCard = ({
    title,
    items,
    icon: Icon,
    cols = 2,
    fullWidthLastItem = true
}: {
    title: string;
    items: CustomerDetail[];
    icon: React.ComponentType<{ className?: string }>;
    cols?: 1 | 2 | 3;
    fullWidthLastItem?: boolean;
}) => (
    <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden avoid-break page-break-inside-avoid">
        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200">
            <div className="flex items-center">
                <div className="w-6 h-6 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                    <Icon className="h-3 w-3 text-blue-600" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
            </div>
        </div>
        <div className="p-4">
            <div className={`grid gap-3 ${cols === 1 ? 'grid-cols-1' :
                cols === 2 ? 'grid-cols-2' :
                    'grid-cols-3'
                }`}>
                {items.slice(0, fullWidthLastItem ? -1 : items.length).map((item, index) => (
                    <CustomerDetailItem key={index} label={item.label} value={item.value} />
                ))}
            </div>
            {fullWidthLastItem && items.length > 0 && items[items.length - 1] && (
                <div className="mt-3 pt-3 border-t border-slate-100">
                    <CustomerDetailItem label={items[items.length - 1]!.label} value={items[items.length - 1]!.value} />
                </div>
            )}
        </div>
    </div>
);

type Props = {
    job: TransformedJob;
    operatorData: SettingsData | null;
    vehicleClasses: VehicleClass[];
    luggageTypes: LuggageType[];
    journeyTypes: JourneyType[];
    vehicleTypes: VehicleType[];
    operatorTimeZone: string;
    currencySign: string;
};

export const JobPdfTemplate = ({ job, operatorData, vehicleClasses, luggageTypes, journeyTypes, vehicleTypes, operatorTimeZone, currencySign }: Props) => {
    if (!job) {
        return (
            <div className="flex h-full items-center justify-center bg-white">
                <div className="text-center">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <span className="text-slate-400 text-2xl">📄</span>
                    </div>
                    <p className="text-slate-600 text-lg font-medium">No job data available</p>
                </div>
            </div>
        );
    }

    const { data: business, isLoading: isLoadingBusiness } = useBusiness(job.customer?.businessId);

    const vehicleClassName =
        vehicleClasses.find((vc) => vc.id === job.vehicleClassId)?.name || "-";
    const luggageTypeName =
        luggageTypes.find((luggage) => luggage.id === job.luggageId)?.name || "-";
    const JourneyTypeName =
        journeyTypes.find((journey) => journey.id === job.journeyTypeId)?.name ||
        "-";

    const JOURNEY_INFO = [
        { label: "Type of Journey", value: JourneyTypeName },
        { label: "Vehicle Class", value: vehicleClassName },
        { label: "Luggage", value: luggageTypeName },
        { label: "Notes", value: job?.notes || "None" },
    ];

    return (
        <div
            id="pdf-content"
            className="pdf-container mx-auto bg-white"
            style={{
                fontSize: "13px",
                width: "210mm",
                minHeight: "297mm",
                maxWidth: "210mm",
                boxSizing: "border-box",
                margin: "0 auto",
                padding: "20mm 15mm", // Added proper page margins
                fontFamily: "system-ui, -apple-system, sans-serif",
                lineHeight: "1.4",
                overflow: "hidden",
            }}
        >
            {/* Document Title */}
            <div className="bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 avoid-break page-break-inside-avoid -mx-4 -mt-4 px-6 py-4 mb-6">
                <div className="flex justify-between items-center">
                    <div className="text-center flex-1">
                        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                            {job.type === "Booking" ? "BOOKING CONFIRMATION" : "QUOTATION PROPOSAL"}
                        </h1>
                    </div>
                    
                    {/* Prominent Job Prefix Display */}
                    <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 rounded-lg shadow-lg">
                        <div className="text-center">
                            <div className="text-2xl font-bold tracking-wider mb-1">
                                {job.prefix || job.id || 'N/A'}
                            </div>
                            <div className="text-xs font-medium opacity-90 uppercase tracking-wide">
                                {job.type === "Booking" ? "Booking Reference" : "Quote Reference"}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Header Section */}
            <div className="mb-6 avoid-break page-break-inside-avoid">
                <QuotationHeader job={job} business={business} operator={operatorData || undefined} />
            </div>

            {/* Main Content */}
            <div className="space-y-6">
                {/* Journey Information */}
                <div className="page-break-inside-avoid">
                    <InfoCard
                        title="Journey Information"
                        items={JOURNEY_INFO}
                        icon={JourneyTypeIcon}
                        cols={2}
                        fullWidthLastItem={true}
                    />
                </div>

                {/* Journey Details */}
                {job.journeys?.map((journey, journeyIndex) => (
                    <div key={journeyIndex} className="space-y-4 page-break-inside-avoid journey-section">
                        <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden avoid-break">
                            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3 border-b border-slate-200">
                                <div className="flex items-center">
                                    <div className="w-6 h-6 bg-blue-500 rounded-lg flex items-center justify-center mr-3">
                                        <span className="text-white font-bold text-xs">{journeyIndex + 1}</span>
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900">
                                        Journey {journeyIndex + 1}
                                    </h3>
                                </div>
                            </div>

                            <div className="p-4 space-y-4">
                                {journey.flightNumber && (
                                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 avoid-break">
                                        <div className="flex items-center">
                                            <div className="w-5 h-5 bg-amber-500 rounded flex items-center justify-center mr-2">
                                                <span className="text-white text-xs font-bold">✈</span>
                                            </div>
                                            <div>
                                                <Label className="text-xs font-medium text-amber-700 uppercase tracking-wide">Flight Number</Label>
                                                <p className="text-sm font-semibold text-amber-900 mt-1">
                                                    {journey.flightNumber.toString()}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div className="page-break-inside-avoid">
                                    <MovementDetailsTable
                                        collection={journey.collection}
                                        destination={journey.destination}
                                        stops={journey.stops}
                                        returnCollection={journey.returnCollection}
                                        returnDestination={journey.returnDestination}
                                        returnStops={journey.returnStops}
                                        isVehicleToStay={journey.return}
                                        operatorTimeZone={operatorTimeZone}
                                    />
                                </div>

                                {journey.movements?.length > 0 && (
                                    <div className="page-break-inside-avoid">
                                        <Movments
                                            movements={journey.movements}
                                            vehicleTypes={vehicleTypes}
                                            currencySign={currencySign}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                ))}

                {/* Terms and Conditions */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 avoid-break page-break-inside-avoid mt-8">
                    <div className="flex items-center mb-3">
                        <div className="w-5 h-5 bg-slate-400 rounded flex items-center justify-center mr-2">
                            <span className="text-white text-xs font-bold">i</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">Terms & Conditions</h3>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                        This quotation has been prepared based on the times and destinations provided to us.
                        Should you wish to modify any of the details, the price will be adjusted accordingly.
                        All prices are subject to our standard terms and conditions.
                    </p>
                </div>

                {/* Action Buttons for Quotes */}
                {(job.type === 'Quote') && (
                    <div className="flex justify-center space-x-3 py-6 avoid-break page-break-inside-avoid">
                        <button
                            className="inline-flex items-center px-4 py-2 border border-slate-300 rounded-lg text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 transition-colors"
                            style={{ cursor: "pointer" }}
                        >
                            <XIcon className="w-3 h-3 mr-2" />
                            Decline Quote
                        </button>

                        <button
                            className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 transition-colors"
                            style={{ cursor: "pointer" }}
                        >
                            <Check className="w-3 h-3 mr-2" />
                            Accept Quote
                        </button>
                    </div>
                )}
            </div>

            {/* Footer */}
            <div className="mt-8 border-t border-slate-200 bg-slate-50 avoid-break page-break-inside-avoid -mx-4 -mb-4 px-6 py-3">
                <div className="text-center">
                    <p className="text-xs text-slate-500">
                        This document was generated on {new Date().toLocaleDateString()} • {operatorData?.companyName || 'Company Name'}
                    </p>
                </div>
            </div>
        </div>
    );
};
