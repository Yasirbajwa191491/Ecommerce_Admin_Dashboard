"use client";

import { use, useEffect, useState } from "react";
import { toast } from "sonner";
import { AcceptDeclineButtons } from '~/components/features/jobs/pdf/AcceptDeclineButtons';
import { QuotationHeader } from '~/components/features/jobs/pdf/JobHeader';
import Movments from '~/components/features/jobs/pdf/Movments';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Label } from '~/components/ui/label';
import { Skeleton } from '~/components/ui/skeleton';
import { currencySymbols } from '~/constants/Data';
import type { DeclineReason, VehicleType } from '~/hooks';
import type { JourneyType } from '~/hooks/queries/use-journey-type';
import type { LuggageType } from '~/hooks/queries/use-luggage-types';
import type { VehicleClass } from '~/hooks/queries/use-vehicle-classes';
import { decodeId, encodeId } from "~/lib/utils/idHasher";
import type { SettingsData } from '~/lib/validations/operator-settings';
import { getPublicBusinessById } from "~/server/business";
import { getPublicAllDeclineReasons } from "~/server/decline-reasons";
import { getPublicInvoices } from "~/server/invoices";
import { getPublicJobById } from "~/server/jobs";
import { getPublicAllJourneyTypes } from '~/server/journey-types';
import { getPublicAllLuggageTypes } from '~/server/luggage-type';
import { getPublicOperatorSettings } from '~/server/operator_settings';
import { getPublicOperatorById } from '~/server/operators';
import { getPublicAllVehicleClasses } from '~/server/vehicle-classes';
import { getPublicAllVehicleTypes } from '~/server/vehicle-types';

type CustomerDetail = {
    label: string;
    value?: string | null;
};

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
    <Card className="flex-1 border-none" style={{ backgroundColor: '#F1F5F9' }}>
        <CardHeader className="flex flex-row items-center gap-2">
            <Icon className="h-5 w-5 text-black" />
            <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className={`grid grid-cols-1 gap-4 ${cols === 1 ? 'md:grid-cols-1' :
                cols === 2 ? 'md:grid-cols-2' :
                    'md:grid-cols-3'
                }`}>
                {items.slice(0, fullWidthLastItem ? -1 : items.length).map((item, index) => (
                    <CustomerDetailItem key={index} {...item} />
                ))}
            </div>

            {fullWidthLastItem && items.length > 0 && (
                <div className="md:col-span-3">
                    <CustomerDetailItem {...items[items.length - 1]} />
                </div>
            )}
        </CardContent>
    </Card>
);

const CustomerDetailItem = ({ label, value }: CustomerDetail) => (
    <div>
        <Label className="text-base text-[#737373] font-normal">{label}</Label>
        <p className="text-base font-semibold text-black">{value ?? '-'}</p>
    </div>
);

const LoadingSkeleton = () => (
    <div className="min-h-screen bg-gray-50">
        <div className="px-4 py-6 space-y-6 pb-32">
            {/* Quote Summary Card Skeleton */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="space-y-4">
                    <Skeleton className="h-6 w-48" />
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-3/4" />
                        </div>
                        <div className="space-y-2">
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-2/3" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Banner Skeletons - Total Price (left) and Quote Reference (right) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Total Price Banner Skeleton */}
                <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl p-6 shadow-lg">
                    <div className="text-center space-y-3">
                        <Skeleton className="h-4 w-20 mx-auto bg-white/20" />
                        <Skeleton className="h-12 w-32 mx-auto bg-white/20" />
                        <div className="flex flex-col md:flex-row items-center justify-center md:space-x-4 space-y-2 md:space-y-0">
                            <Skeleton className="h-4 w-24 bg-white/20" />
                            <Skeleton className="h-4 w-24 bg-white/20" />
                        </div>
                    </div>
                </div>

                {/* Quote Reference Banner Skeleton */}
                <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 shadow-lg">
                    <div className="text-center space-y-3">
                        <Skeleton className="h-4 w-28 mx-auto bg-white/20" />
                        <Skeleton className="h-10 w-16 mx-auto bg-white/20" />
                        <Skeleton className="h-4 w-36 mx-auto bg-white/20" />
                    </div>
                </div>
            </div>

            {/* Service Overview Skeleton */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <Skeleton className="h-6 w-32 mb-4" />
                <div className="grid grid-cols-2 gap-4 mb-6">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="bg-gray-50 rounded-xl p-4">
                            <div className="flex items-center space-x-2 mb-2">
                                <Skeleton className="h-5 w-5 rounded" />
                                <Skeleton className="h-4 w-20" />
                            </div>
                            <Skeleton className="h-4 w-full" />
                        </div>
                    ))}
                </div>
            </div>

            {/* Journey Details Skeleton */}
            {[...Array(2)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    {/* Journey Header */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                                <Skeleton className="w-8 h-8 rounded-full bg-white/20" />
                                <Skeleton className="h-5 w-24 bg-white/20" />
                            </div>
                            <Skeleton className="h-8 w-16 rounded-full bg-white/20" />
                        </div>
                    </div>

                    {/* Journey Content */}
                    <div className="p-6 space-y-4">
                        {/* Timeline */}
                        {[...Array(3)].map((_, j) => (
                            <div key={j} className="flex items-start space-x-4">
                                <Skeleton className="w-10 h-10 rounded-full" />
                                <div className="flex-1 space-y-2">
                                    <Skeleton className="h-4 w-32" />
                                    <Skeleton className="h-4 w-48" />
                                    <Skeleton className="h-3 w-40" />
                                </div>
                            </div>
                        ))}

                        {/* Vehicle Pricing */}
                        <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                            <div className="hidden md:block">
                                <Skeleton className="h-8 w-full" />
                                <Skeleton className="h-6 w-full mt-2" />
                            </div>
                            <div className="md:hidden space-y-3">
                                <div className="bg-slate-50 p-3 rounded">
                                    <Skeleton className="h-5 w-32" />
                                </div>
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-full" />
                                    <Skeleton className="h-4 w-full" />
                                    <Skeleton className="h-6 w-full" />
                                </div>
                            </div>

                        </div>
                    </div>
                </div>
            ))}

            {/* Bottom Action Buttons Skeleton */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 z-50">
                <div className="flex space-x-3">
                    <Skeleton className="h-12 flex-1 rounded-lg" />
                    <Skeleton className="h-12 flex-1 rounded-lg" />
                </div>
            </div>
        </div>
    </div>
);

interface PageProps {
    params: Promise<{
        operatorId: string;
        jobId: string;
    }>;
    searchParams: Record<string, string>;
}

interface OperatorInfoType {
    id: string | number;
    name: string;
    slug: string | null;
    logo: string | null;
    domain: string | null;
    countryCode: string | null;
    currency: string | null;
    timeZone: string;
    createdAt: string | Date;
}

export default function CustomerJobPage({ params }: PageProps) {
    const { operatorId, jobId } = use(params);

    // const { operatorId, jobId } = useParams();

    const [jobData, setJobData] = useState<any>(null);
    const [operatorData, setOperatorData] = useState<SettingsData | null>(null);

    const [vehicleClasses, setVehicleClasses] = useState<VehicleClass[]>([]);
    const [luggageTypes, setLuggageTypes] = useState<LuggageType[]>([]);
    const [journeyTypes, setJourneyTypes] = useState<JourneyType[]>([]);
    const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
    const [operatorInfo, setOperatorInfo] = useState<OperatorInfoType | null>(null);
    const [invoices, setInvoices] = useState<any[]>([]);

    const [declineReasons, setDeclineReasons] = useState<DeclineReason[]>([]);

    const [invoiceExists, setInvoiceExists] = useState(false);
    const [invoiceId, setInvoiceId] = useState<string | null>(null);
    const [matchingInvoice, setMatchingInvoice] = useState<any | null>(null);

    const [businessData, setBusinessData] = useState<any | null>(null);


    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Helper function to format date and time with proper timezone conversion
    const formatDateTime = (dateValue: any, timezone: string = 'Europe/London') => {
        try {
            if (!dateValue) return null;

            const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
            if (isNaN(date.getTime())) return null;

            // Use Intl.DateTimeFormat for proper timezone conversion
            const timeOptions: Intl.DateTimeFormatOptions = {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
                timeZone: timezone
            };

            const dateOptions: Intl.DateTimeFormatOptions = {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: timezone
            };

            const time = date.toLocaleTimeString('en-GB', timeOptions);
            const dateStr = date.toLocaleDateString('en-GB', dateOptions);

            // Get day with proper timezone using DateTimeFormat
            const dayFormatter = new Intl.DateTimeFormat('en-GB', {
                day: 'numeric',
                timeZone: timezone
            });
            const dayInTimezone = parseInt(dayFormatter.format(date));
            const suffix = dayInTimezone % 10 === 1 && dayInTimezone !== 11 ? 'st' :
                dayInTimezone % 10 === 2 && dayInTimezone !== 12 ? 'nd' :
                    dayInTimezone % 10 === 3 && dayInTimezone !== 13 ? 'rd' : 'th';

            const fullDate = `${time} ${dateStr.replace(/\d+/, `${dayInTimezone}${suffix}`)}`;

            return { time, fullDate };
        } catch (error) {
            console.error('Date formatting error:', error);
            return null;
        }
    };

    const decodedJobId = decodeId(jobId);

    const [betterAuthUrl, setBetterAuthUrl] = useState("");

    useEffect(() => {
        const fetchAuthUrl = async () => {
            try {
                const response = await fetch("/api/auth-url");
                const data = await response.json();
                setBetterAuthUrl(data.url);
            } catch (error) {
                // Fallback to empty string or a default value
                setBetterAuthUrl("");
            }
        };

        fetchAuthUrl();
    }, []);

    useEffect(() => {
        fetchData();
    }, [operatorId, decodedJobId]);


    useEffect(() => {
        const fetchBusinessData = async () => {
            if (jobData?.customer?.businessId) {
                try {
                    const businessResponse = await getPublicBusinessById(
                        operatorId,
                        jobData?.customer?.businessId
                    );
                    setBusinessData(businessResponse);
                } catch (err) {
                    console.error("Failed to fetch business data:", err);
                }
            }
        };

        if (jobData) {
            fetchBusinessData();
        }
    }, [jobData, operatorId]);


    const checkForMatchingInvoice = (
        invoices: any[],
        jobId: number
    ): { exists: boolean; invoiceId: string | null; matchingInvoice: any | null } => {
        if (!invoices || invoices.length === 0) {
            return { exists: false, invoiceId: null, matchingInvoice: null };
        }

        const hasMatchingJobId = invoices.some((invoice) =>
            invoice.items?.some((item) => item.jobId === jobId)
        );

        if (!hasMatchingJobId) {
            return { exists: false, invoiceId: null, matchingInvoice: null };
        }

        // Find the first invoice with a matching jobId in its items
        const foundInvoice = invoices.find((invoice) =>
            invoice.items?.some((item) => item.jobId === jobId)
        );

        if (!foundInvoice) {
            return { exists: false, invoiceId: null, matchingInvoice: null };
        }

        return {
            exists: true,
            invoiceId: foundInvoice.id,
            matchingInvoice: foundInvoice,
        };
    };

    const updateInvoiceState = (
        invoices: any[],
        bookingId: number,
        setInvoiceExists: React.Dispatch<React.SetStateAction<boolean>>,
        setInvoiceId: React.Dispatch<React.SetStateAction<string | null>>,
        setMatchingInvoice: React.Dispatch<React.SetStateAction<any | null>>
    ) => {
        const { exists, invoiceId, matchingInvoice } = checkForMatchingInvoice(
            invoices,
            bookingId
        );

        setInvoiceExists(exists);
        setInvoiceId(invoiceId);
        setMatchingInvoice(matchingInvoice);
    };

    const fetchData = async () => {
        try {
            setIsLoading(true);
            setError(null);

            const [jobResponse, operatorSettings, vehicleClasses, luggageTypes, journeyTypes, vehicleTypes, operatorInfo, invoicesResponse, declineReasonsResponse] = await Promise.all([
                getPublicJobById(operatorId, Number(decodedJobId)),
                getPublicOperatorSettings(operatorId),
                getPublicAllVehicleClasses(operatorId),
                getPublicAllLuggageTypes(operatorId),
                getPublicAllJourneyTypes(operatorId),
                getPublicAllVehicleTypes(operatorId),
                getPublicOperatorById(operatorId),
                getPublicInvoices(operatorId),
                getPublicAllDeclineReasons(operatorId, 'quotes')
            ]);

            if (!jobResponse.success) {
                throw new Error(jobResponse.error || "Failed to fetch job data");
            }

            setJobData(jobResponse.data);
            setOperatorData(operatorSettings);
            setVehicleClasses(vehicleClasses);
            setLuggageTypes(luggageTypes);
            setJourneyTypes(journeyTypes);
            setVehicleTypes(vehicleTypes);
            setOperatorInfo(operatorInfo);
            setInvoices(invoicesResponse.invoices);
            setDeclineReasons(declineReasonsResponse);

            updateInvoiceState(
                invoicesResponse.invoices,
                Number(decodedJobId),
                setInvoiceExists,
                setInvoiceId,
                setMatchingInvoice
            );
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unknown error occurred");
            toast.error("Failed to load data");
        } finally {
            setIsLoading(false);
        }
    };
    const handleStatusChange = () => {
        fetchData();
    };

    if (isLoading) {
        return <LoadingSkeleton />;
    }

    if (error) {
        return (
            <div className="flex items-center justify-center h-screen">
                <div className="text-center">
                    <p className="text-red-500 mb-4">{error}</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (!jobData) return <div>Job not found</div>;

    const getVehicleClassName = (id: string) => {
        const found = vehicleClasses.find(vc => vc.id === id);
        return found ? found.name : '-';
    };

    const getLuggageTypeName = (id: string) => {
        const found = luggageTypes.find(lt => lt.id === id);
        return found ? found.name : '-';
    };

    const getJourneyTypeName = (id: string) => {
        const found = journeyTypes.find(jt => jt.id === id);
        return found ? found.name : '-';
    };

    const JOURNEY_INFO = [
        { label: "Type of Journey", value: getJourneyTypeName(jobData?.journeyTypeId) },
        { label: "Vehicle Class", value: getVehicleClassName(jobData?.vehicleClassId) },
        { label: "Luggage", value: getLuggageTypeName(jobData?.luggageId) },
        { label: "Notes", value: jobData?.notes || '-' },
    ];

    const currencySymbol = currencySymbols[operatorInfo?.currency || 'GBP'] || '£';

    // Helper function to format full address
    const formatFullAddress = (address: any) => {
        if (!address) return '';

        const parts = [
            address.firstLineAddress,
            address.secondLineAddress,
            address.county || address.name, // fallback to name if county not available
            address.postCode,
            address.country
        ].filter(Boolean); // Remove empty/null values

        return parts.length > 0 ? parts.join(', ') : address.name || '';
    };

    const PayButton = ({ invoice, currencySymbol }: { invoice: any; currencySymbol: string }) => {
        const handlePay = () => {
            const hashedId = encodeId(invoice.id);
            const paymentUrl = `${betterAuthUrl}/customer/payment/${operatorId}/${hashedId}`;
            window.open(paymentUrl, '_blank', 'noopener,noreferrer');
        };

        return (
            <div className="mt-6 flex justify-center mb-6">
                <button
                    onClick={handlePay}
                    className="px-6 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors"
                >
                    Pay Invoice #{invoice.invoiceNumber}
                </button>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Main Content */}
            <div className="px-4 py-6 space-y-6 pb-32">

                {/* Quote Summary Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <QuotationHeader job={jobData} business={businessData} operator={operatorData} />
                </div>

                {/* Booking Status Alerts */}
                {jobData.type === 'Booking' && (
                    <>
                        {/* New Booking Status - Awaiting Confirmation */}
                        {jobData.bookingStatus === 'New' && (
                            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6">
                                <div className="flex items-start space-x-3">
                                    <div className="flex-shrink-0 w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                                        <span className="text-amber-600 text-lg">⏳</span>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-lg font-semibold text-amber-900 mb-2">
                                            Awaiting Confirmation
                                        </h3>
                                        <p className="text-amber-800 leading-relaxed">
                                            This job is awaiting confirmation from <span className="font-semibold">{operatorInfo?.name || 'the operator'}</span>.
                                            You will receive a notification once your booking has been confirmed.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Provisional Booking Status - Deposit Required */}
                        {jobData.bookingStatus === 'Provisional' && jobData.bookingStatus !== 'Confirmed' && operatorData?.depositRequired && (
                            <div className="bg-red-50 border border-red-200 rounded-2xl p-6">
                                <div className="flex items-start space-x-3">
                                    <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                                        <span className="text-red-600 text-lg">💳</span>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-lg font-semibold text-red-900 mb-2">
                                            Deposit Required
                                        </h3>
                                        {/* Calculate deposit amount from operator settings instead of invoice dueAmount */}
                                        {matchingInvoice && (operatorData as any)?.depositType && (
                                            (() => {
                                                // Calculate correct deposit amount
                                                let depositAmount = 0;
                                                const totalPrice = jobData.journeys?.reduce((total: number, journey: any) => {
                                                    const journeyTotal = journey.movements?.reduce((movTotal: number, movement: any) => {
                                                        return movTotal + (movement.totalPrice || 0);
                                                    }, 0) || 0;
                                                    return total + journeyTotal;
                                                }, 0) || 0;

                                                if ((operatorData as any)?.depositType === 'Fixed' && (operatorData as any)?.depositFixedAmount) {
                                                    depositAmount = (operatorData as any).depositFixedAmount;
                                                } else if ((operatorData as any)?.depositType === 'Percentage' && (operatorData as any)?.depositPercentage) {
                                                    depositAmount = (totalPrice * (operatorData as any).depositPercentage) / 100;
                                                }

                                                return (
                                                    <p className="text-red-800 leading-relaxed mb-4">
                                                        Provisional booking. Please pay the deposit of{' '}
                                                        <span className="font-semibold">
                                                            {new Intl.NumberFormat('en-GB', {
                                                                style: 'currency',
                                                                currency: operatorInfo?.currency || 'GBP'
                                                            }).format(depositAmount)}
                                                        </span>{' '}
                                                        to confirm your booking.
                                                    </p>
                                                );
                                            })()
                                        ) || (
                                                <p className="text-red-800 leading-relaxed mb-4">
                                                    Provisional booking. Invoice generation is processing. Please check back shortly for payment details.
                                                </p>
                                            )}

                                        {/* Payment Button for Provisional Bookings */}
                                        {matchingInvoice && (operatorData as any)?.depositType && (
                                            <div className="flex justify-start">
                                                <button
                                                    onClick={() => {
                                                        const hashedId = encodeId(matchingInvoice.id);
                                                        const paymentUrl = `/customer/payment/${operatorId}/${hashedId}`;
                                                        window.open(paymentUrl, '_blank', 'noopener,noreferrer');
                                                    }}
                                                    className="px-6 py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors inline-flex items-center space-x-2"
                                                >
                                                    <span>💳</span>
                                                    <span>Pay Deposit Now</span>
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Confirmed Booking Status */}
                        {jobData.bookingStatus === 'Confirmed' && (
                            <div className="bg-green-50 border border-green-200 rounded-2xl p-6">
                                <div className="flex items-start space-x-3">
                                    <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                                        <span className="text-green-600 text-lg">✅</span>
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-lg font-semibold text-green-900 mb-2">
                                            Booking Confirmed
                                        </h3>
                                        <p className="text-green-800 leading-relaxed">
                                            Your booking has been confirmed by <span className="font-semibold">{operatorInfo?.name || 'the operator'}</span>.
                                            You will receive further details closer to your journey date.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* Quote Reference & Total Price Banners */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Total Price Banner */}
                    <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-2xl p-6 text-white shadow-lg">
                        <div className="text-center">
                            <p className="text-sm font-medium opacity-90 mb-2">Total Price</p>
                            <div className="text-4xl md:text-5xl font-bold mb-3">
                                {(() => {
                                    const totalPrice = jobData.journeys?.reduce((total: number, journey: any) => {
                                        const journeyTotal = journey.movements?.reduce((movTotal: number, movement: any) => {
                                            return movTotal + (movement.totalPrice || 0);
                                        }, 0) || 0;
                                        return total + journeyTotal;
                                    }, 0) || 0;
                                    return new Intl.NumberFormat('en-GB', {
                                        style: 'currency',
                                        currency: operatorInfo?.currency || 'GBP'
                                    }).format(totalPrice);
                                })()}
                            </div>
                            <div className="flex flex-col md:flex-row items-center justify-center md:space-x-4 space-y-2 md:space-y-0 text-sm opacity-90">
                                <div className="flex items-center space-x-2">
                                    <span>👥</span>
                                    <span>
                                        {(() => {
                                            let totalPax = 0;
                                            jobData.journeys?.forEach((journey: any) => {
                                                if (journey.collection?.passengers) totalPax += journey.collection.passengers;
                                                if (journey.stops) {
                                                    journey.stops.forEach((stop: any) => {
                                                        if (stop.passengers) totalPax += stop.passengers;
                                                    });
                                                }
                                                if (journey.destination?.passengers) totalPax += journey.destination.passengers;
                                                if (journey.returnCollection?.passengers) totalPax += journey.returnCollection.passengers;
                                                if (journey.returnStops) {
                                                    journey.returnStops.forEach((returnStop: any) => {
                                                        if (returnStop.passengers) totalPax += returnStop.passengers;
                                                    });
                                                }
                                                if (journey.returnDestination?.passengers) totalPax += journey.returnDestination.passengers;
                                            });
                                            return `${totalPax} passengers`;
                                        })()}
                                    </span>
                                </div>
                                <div className="hidden md:block w-px h-4 bg-white/30"></div>
                                <div className="flex items-center space-x-2">
                                    <span>💰</span>
                                    <span>
                                        {(() => {
                                            const totalPrice = jobData.journeys?.reduce((total: number, journey: any) => {
                                                const journeyTotal = journey.movements?.reduce((movTotal: number, movement: any) => {
                                                    return movTotal + (movement.totalPrice || 0);
                                                }, 0) || 0;
                                                return total + journeyTotal;
                                            }, 0) || 0;

                                            let totalPax = 0;
                                            jobData.journeys?.forEach((journey: any) => {
                                                if (journey.collection?.passengers) totalPax += journey.collection.passengers;
                                                if (journey.stops) {
                                                    journey.stops.forEach((stop: any) => {
                                                        if (stop.passengers) totalPax += stop.passengers;
                                                    });
                                                }
                                                if (journey.destination?.passengers) totalPax += journey.destination.passengers;
                                                if (journey.returnCollection?.passengers) totalPax += journey.returnCollection.passengers;
                                                if (journey.returnStops) {
                                                    journey.returnStops.forEach((returnStop: any) => {
                                                        if (returnStop.passengers) totalPax += returnStop.passengers;
                                                    });
                                                }
                                                if (journey.returnDestination?.passengers) totalPax += journey.returnDestination.passengers;
                                            });

                                            const pricePerPax = totalPax > 0 ? totalPrice / totalPax : 0;
                                            return `${new Intl.NumberFormat('en-GB', {
                                                style: 'currency',
                                                currency: operatorInfo?.currency || 'GBP'
                                            }).format(pricePerPax)} per person`;
                                        })()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Quote Reference Banner */}
                    <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl p-6 text-white shadow-lg">
                        <div className="text-center">
                            <p className="text-sm font-medium opacity-90 mb-2">Quote Reference</p>
                            <div className="text-4xl font-bold tracking-wider">
                                {jobData.prefix || jobData.id || 'N/A'}
                            </div>
                            <p className="text-sm opacity-75 mt-2">
                                {jobData.type === 'Booking' ? 'Booking Confirmation' : 'Transportation Quote'}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Service Overview */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">Service Details</h2>

                    <div className="grid grid-cols-2 gap-4 mb-6">
                        {[
                            {
                                label: "Vehicle Class",
                                value: JOURNEY_INFO.find(item => item.label === "Vehicle Class")?.value || '-',
                                icon: "🚗"
                            },
                            {
                                label: "Journey Type",
                                value: JOURNEY_INFO.find(item => item.label === "Type of Journey")?.value || '-',
                                icon: "🛣️"
                            },
                        ].map((item, index) => (
                            <div key={index} className="bg-gray-50 rounded-xl p-4">
                                <div className="flex items-center space-x-2 mb-1">
                                    <span className="text-lg">{item.icon}</span>
                                    <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                                        {item.label}
                                    </span>
                                </div>
                                <p className="font-medium text-gray-900 text-sm">{item.value}</p>
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 gap-4">
                        {[
                            {
                                label: "Luggage",
                                value: JOURNEY_INFO.find(item => item.label === "Luggage")?.value || '-',
                                icon: "🧳"
                            }
                        ].map((item, index) => (
                            <div key={index} className="bg-gray-50 rounded-xl p-4">
                                <div className="flex items-center space-x-2 mb-1">
                                    <span className="text-lg">{item.icon}</span>
                                    <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">
                                        {item.label}
                                    </span>
                                </div>
                                <p className="font-medium text-gray-900 text-sm">{item.value}</p>
                            </div>
                        ))}
                    </div>

                    {/* Notes if available */}
                    {JOURNEY_INFO.find(item => item.label === "Notes")?.value &&
                        JOURNEY_INFO.find(item => item.label === "Notes")?.value !== '-' && (
                            <div className="mt-4 bg-amber-50 rounded-xl p-4 border border-amber-100">
                                <div className="flex items-start space-x-2">
                                    <span className="text-lg">📝</span>
                                    <div>
                                        <p className="text-xs font-medium text-amber-700 uppercase tracking-wide mb-1">
                                            Special Notes
                                        </p>
                                        <p className="text-sm text-amber-800 leading-relaxed">
                                            {JOURNEY_INFO.find(item => item.label === "Notes")?.value}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}
                </div>

                {/* Journey Timeline */}
                <div className="space-y-4">
                    {jobData.journeys?.map((journey: any, journeyIndex: number) => (
                        <div key={journeyIndex} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            {/* Journey Header */}
                            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-3">
                                        <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                                            <span className="text-white font-bold text-sm">{journeyIndex + 1}</span>
                                        </div>
                                        <h3 className="text-white font-semibold">Journey {journeyIndex + 1}</h3>
                                        {journey.flightNumber && (
                                            <div className="bg-white/20 px-3 py-1 rounded-full">
                                                <span className="text-white text-xs font-medium">
                                                    ✈️ {journey.flightNumber}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="bg-white/20 px-4 py-2 rounded-full flex items-center">
                                        <span className="text-white text-2xl font-bold">
                                            {(() => {
                                                let totalPax = 0;
                                                if (journey.collection?.passengers) totalPax += journey.collection.passengers;
                                                if (journey.stops) {
                                                    journey.stops.forEach((stop: any) => {
                                                        if (stop.passengers) totalPax += stop.passengers;
                                                    });
                                                }
                                                if (journey.destination?.passengers) totalPax += journey.destination.passengers;
                                                if (journey.returnCollection?.passengers) totalPax += journey.returnCollection.passengers;
                                                if (journey.returnStops) {
                                                    journey.returnStops.forEach((returnStop: any) => {
                                                        if (returnStop.passengers) totalPax += returnStop.passengers;
                                                    });
                                                }
                                                if (journey.returnDestination?.passengers) totalPax += journey.returnDestination.passengers;
                                                return totalPax;
                                            })()}
                                        </span>
                                        <span className="text-white text-sm ml-1 opacity-90 font-medium">PAX</span>
                                    </div>
                                </div>
                            </div>

                            {/* Journey Content */}
                            <div className="p-6">
                                {/* Timeline */}
                                <div className="space-y-4 mb-6">
                                    {/* Collection */}
                                    {journey.collection && (
                                        <div className="flex items-start space-x-4">
                                            <div className="flex-shrink-0 w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mt-1">
                                                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between mb-1">
                                                    <p className="text-sm font-medium text-gray-900">Collection</p>
                                                    {journey.collection.passengers > 0 && (
                                                        <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                                                            {journey.collection.passengers} pax
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-gray-600 mb-2">{formatFullAddress(journey.collection)}</p>
                                                <div className="space-y-1">
                                                    {journey.collection.arrivalDate && (
                                                        <p className="text-xs text-gray-500">
                                                            📅 <span className="font-medium">Arrival:</span> {(() => {
                                                                const formatted = formatDateTime(journey.collection.arrivalDate, operatorInfo?.timeZone || 'Europe/London');
                                                                return formatted?.fullDate || 'Invalid date';
                                                            })()}
                                                        </p>
                                                    )}
                                                    {journey.collection.departureDate && (
                                                        <p className="text-xs text-gray-500">
                                                            🚀 <span className="font-medium">Departure:</span> {(() => {
                                                                const formatted = formatDateTime(journey.collection.departureDate, operatorInfo?.timeZone || 'Europe/London');
                                                                return formatted?.fullDate || 'Invalid date';
                                                            })()}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Stops */}
                                    {journey.stops?.map((stop: any, stopIndex: number) => (
                                        <div key={stopIndex} className="flex items-start space-x-4">
                                            <div className="flex-shrink-0 w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center mt-1">
                                                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between mb-1">
                                                    <p className="text-sm font-medium text-gray-900">Stop {stopIndex + 1}</p>
                                                    {stop.passengers > 0 && (
                                                        <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                                                            {stop.passengers} pax
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-gray-600 mb-2">{formatFullAddress(stop)}</p>
                                                <div className="space-y-1">
                                                    {stop.arrivalDate && (
                                                        <p className="text-xs text-gray-500">
                                                            📅 <span className="font-medium">Arrival:</span> {(() => {
                                                                const formatted = formatDateTime(stop.arrivalDate, operatorInfo?.timeZone || 'Europe/London');
                                                                return formatted?.fullDate || 'Invalid date';
                                                            })()}
                                                        </p>
                                                    )}
                                                    {stop.departureDate && (
                                                        <p className="text-xs text-gray-500">
                                                            🚀 <span className="font-medium">Departure:</span> {(() => {
                                                                const formatted = formatDateTime(stop.departureDate, operatorInfo?.timeZone || 'Europe/London');
                                                                return formatted?.fullDate || 'Invalid date';
                                                            })()}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}

                                    {/* Destination */}
                                    {journey.destination && (
                                        <div className="flex items-start space-x-4">
                                            <div className="flex-shrink-0 w-10 h-10 bg-red-100 rounded-full flex items-center justify-center mt-1">
                                                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between mb-1">
                                                    <p className="text-sm font-medium text-gray-900">Destination</p>
                                                    {journey.destination.passengers > 0 && (
                                                        <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                                                            {journey.destination.passengers} pax
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-sm text-gray-600 mb-2">{formatFullAddress(journey.destination)}</p>
                                                <div className="space-y-1">
                                                    {journey.destination.arrivalDate && (
                                                        <p className="text-xs text-gray-500">
                                                            📅 <span className="font-medium">Arrival:</span> {(() => {
                                                                const formatted = formatDateTime(journey.destination.arrivalDate, operatorInfo?.timeZone || 'Europe/London');
                                                                return formatted?.fullDate || 'Invalid date';
                                                            })()}
                                                        </p>
                                                    )}
                                                    {journey.destination.departureDate && (
                                                        <p className="text-xs text-gray-500">
                                                            🚀 <span className="font-medium">Departure:</span> {(() => {
                                                                const formatted = formatDateTime(journey.destination.departureDate, operatorInfo?.timeZone || 'Europe/London');
                                                                return formatted?.fullDate || 'Invalid date';
                                                            })()}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Return Journey */}
                                    {(journey.return || journey.isReturn) && journey.returnCollection && (
                                        <>
                                            <div className="flex justify-center py-2">
                                                <div className="bg-purple-100 text-purple-700 px-4 py-2 rounded-full text-xs font-medium">
                                                    🔄 Return Journey
                                                </div>
                                            </div>

                                            {/* Return Collection */}
                                            <div className="flex items-start space-x-4">
                                                <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mt-1">
                                                    <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center justify-between mb-1">
                                                        <p className="text-sm font-medium text-gray-900">Return Collection</p>
                                                        {journey.returnCollection.passengers > 0 && (
                                                            <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                                                                {journey.returnCollection.passengers} pax
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-sm text-gray-600 mb-2">{formatFullAddress(journey.returnCollection)}</p>
                                                    <div className="space-y-1">
                                                        {journey.returnCollection.arrivalDate && (
                                                            <p className="text-xs text-gray-500">
                                                                📅 <span className="font-medium">Arrival:</span> {(() => {
                                                                    const formatted = formatDateTime(journey.returnCollection.arrivalDate, operatorInfo?.timeZone || 'Europe/London');
                                                                    return formatted?.fullDate || 'Invalid date';
                                                                })()}
                                                            </p>
                                                        )}
                                                        {journey.returnCollection.departureDate && (
                                                            <p className="text-xs text-gray-500">
                                                                🚀 <span className="font-medium">Departure:</span> {(() => {
                                                                    const formatted = formatDateTime(journey.returnCollection.departureDate, operatorInfo?.timeZone || 'Europe/London');
                                                                    return formatted?.fullDate || 'Invalid date';
                                                                })()}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Return Stops */}
                                            {journey.returnStops?.map((returnStop: any, returnStopIndex: number) => (
                                                <div key={returnStopIndex} className="flex items-start space-x-4">
                                                    <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mt-1">
                                                        <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <p className="text-sm font-medium text-gray-900">Return Stop {returnStopIndex + 1}</p>
                                                            {returnStop.passengers > 0 && (
                                                                <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                                                                    {returnStop.passengers} pax
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm text-gray-600 mb-2">{formatFullAddress(returnStop)}</p>
                                                        <div className="space-y-1">
                                                            {returnStop.arrivalDate && (
                                                                <p className="text-xs text-gray-500">
                                                                    📅 <span className="font-medium">Arrival:</span> {(() => {
                                                                        const date = new Date(returnStop.arrivalDate);
                                                                        const dateStr = date.toLocaleDateString('en-GB', {
                                                                            weekday: 'long',
                                                                            day: 'numeric',
                                                                            month: 'long',
                                                                            year: 'numeric'
                                                                        });
                                                                        const day = date.getDate();
                                                                        const suffix = day % 10 === 1 && day !== 11 ? 'st' :
                                                                            day % 10 === 2 && day !== 12 ? 'nd' :
                                                                                day % 10 === 3 && day !== 13 ? 'rd' : 'th';
                                                                        return dateStr.replace(/\d+/, `${day}${suffix}`);
                                                                    })()}
                                                                </p>
                                                            )}
                                                            {returnStop.departureDate && (
                                                                <p className="text-xs text-gray-500">
                                                                    🚀 <span className="font-medium">Departure:</span> {(() => {
                                                                        const date = new Date(returnStop.departureDate);
                                                                        const dateStr = date.toLocaleDateString('en-GB', {
                                                                            weekday: 'long',
                                                                            day: 'numeric',
                                                                            month: 'long',
                                                                            year: 'numeric'
                                                                        });
                                                                        const day = date.getDate();
                                                                        const suffix = day % 10 === 1 && day !== 11 ? 'st' :
                                                                            day % 10 === 2 && day !== 12 ? 'nd' :
                                                                                day % 10 === 3 && day !== 13 ? 'rd' : 'th';
                                                                        return dateStr.replace(/\d+/, `${day}${suffix}`);
                                                                    })()}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}

                                            {/* Return Destination */}
                                            {journey.returnDestination && (
                                                <div className="flex items-start space-x-4">
                                                    <div className="flex-shrink-0 w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center mt-1">
                                                        <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <p className="text-sm font-medium text-gray-900">Return Destination</p>
                                                            {journey.returnDestination.passengers > 0 && (
                                                                <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-full text-xs font-medium">
                                                                    {journey.returnDestination.passengers} pax
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-sm text-gray-600 mb-2">{formatFullAddress(journey.returnDestination)}</p>
                                                        <div className="space-y-1">
                                                            {journey.returnDestination.arrivalDate && (
                                                                <p className="text-xs text-gray-500">
                                                                    📅 <span className="font-medium">Arrival:</span> {(() => {
                                                                        const date = new Date(journey.returnDestination.arrivalDate);
                                                                        const dateStr = date.toLocaleDateString('en-GB', {
                                                                            weekday: 'long',
                                                                            day: 'numeric',
                                                                            month: 'long',
                                                                            year: 'numeric'
                                                                        });
                                                                        const day = date.getDate();
                                                                        const suffix = day % 10 === 1 && day !== 11 ? 'st' :
                                                                            day % 10 === 2 && day !== 12 ? 'nd' :
                                                                                day % 10 === 3 && day !== 13 ? 'rd' : 'th';
                                                                        return dateStr.replace(/\d+/, `${day}${suffix}`);
                                                                    })()}
                                                                </p>
                                                            )}
                                                            {journey.returnDestination.departureDate && (
                                                                <p className="text-xs text-gray-500">
                                                                    🚀 <span className="font-medium">Departure:</span> {(() => {
                                                                        const date = new Date(journey.returnDestination.departureDate);
                                                                        const dateStr = date.toLocaleDateString('en-GB', {
                                                                            weekday: 'long',
                                                                            day: 'numeric',
                                                                            month: 'long',
                                                                            year: 'numeric'
                                                                        });
                                                                        const day = date.getDate();
                                                                        const suffix = day % 10 === 1 && day !== 11 ? 'st' :
                                                                            day % 10 === 2 && day !== 12 ? 'nd' :
                                                                                day % 10 === 3 && day !== 13 ? 'rd' : 'th';
                                                                        return dateStr.replace(/\d+/, `${day}${suffix}`);
                                                                    })()}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {/* Vehicle & Pricing */}
                                {!!journey.movements?.length && (
                                    <div className="bg-gray-50 rounded-xl p-4">
                                        <Movments
                                            movements={journey.movements}
                                            vehicleTypes={vehicleTypes}
                                            currencySign={currencySymbol || '£'}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                {/* Payment Section */}
                {invoiceExists && matchingInvoice && (
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                        <div className="text-center">
                            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <span className="text-2xl">💳</span>
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">Ready to Pay?</h3>
                            <p className="text-sm text-gray-600 mb-4">
                                Secure payment powered by our payment partner
                            </p>
                            <PayButton invoice={matchingInvoice} currencySymbol={currencySymbol} />
                        </div>
                    </div>
                )}

                {/* Important Notice */}
                <div className="bg-blue-50 rounded-2xl p-6 border border-blue-100">
                    <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0 w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                            <span className="text-blue-600 text-sm">ℹ️</span>
                        </div>
                        <div>
                            <h3 className="text-sm font-medium text-blue-900 mb-1">Important Information</h3>
                            <p className="text-xs text-blue-800 leading-relaxed">
                                This {jobData.type === 'Quote' ? 'quotation' : 'booking'} is based on the provided details.
                                Changes may affect pricing. All times are in {operatorInfo?.timeZone || 'local time'}.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Floating Action Button */}
            {(jobData.type === 'Quote' && jobData.quoteStatus !== 'Declined') && (
                <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
                    <div className="px-4 py-6 bg-gradient-to-t from-white to-gray-50/50">
                        <div className="mb-3 text-center">
                            <p className="text-sm font-medium text-gray-900">Ready to proceed?</p>
                            <p className="text-xs text-gray-500">Choose an option below</p>
                        </div>
                        <AcceptDeclineButtons
                            operatorId={operatorId}
                            jobId={Number(decodedJobId)}
                            type={jobData.type}
                            onStatusChange={handleStatusChange}
                            declineReasons={declineReasons}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}