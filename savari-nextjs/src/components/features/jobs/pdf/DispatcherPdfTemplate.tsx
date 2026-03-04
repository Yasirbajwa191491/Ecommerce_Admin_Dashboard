"use client";

import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Label } from "~/components/ui/label";
import { type VehicleType } from "~/hooks";
import { type JourneyType } from "~/hooks/queries/use-journey-type";
import { type LuggageType } from "~/hooks/queries/use-luggage-types";
import { type VehicleClass } from "~/hooks/queries/use-vehicle-classes";
import CustomerIcon from "~/icons/CustomerIcon";
import DriverIcon from "~/icons/DriverIcon";
import JourneyTypeIcon from "~/icons/JourneyTypeIcon";
import VehicleIcon from "~/icons/VehicleIcon";
import type { TransformedJourney } from "~/lib/validations/journeys";
import type { SettingsData } from "~/lib/validations/operator-settings";
import type { Driver, Vehicle } from "~/types";
import MovementDetailsTable from "./MovementDetailsTable";


type CustomerDetail = {
    label: string;
    value?: string;
};

type MovementDriver = {
    id: string;
    firstName: string;
    lastName: string;
};

type MovementVehicle = {
    id: string;
    registrationNumber?: string;
    nickname?: string;
    vehicleClassId?: string;
};

type Movement = {
    id: number;
    dateTime: string;
    pickup: string;
    destination: string;
    driver: MovementDriver[];
    vehicle: MovementVehicle[];
    pass: number;
    status: string;
};

type SelectedMovement = {
    id: number;
    jobId: string;
    customer: string;
    customerId: string;
    bookingStatus: string;
    invoiceStatus: string;
    journeys: {
        id: number;
        movement: Movement;
    }[];
};

type Props = {
    selectedMovements: SelectedMovement[];
    allJobs: any;
    journeysData: TransformedJourney[];
    operatorData: SettingsData | null;
    vehicleClasses: VehicleClass[];
    luggageTypes: LuggageType[];
    journeyTypes: JourneyType[];
    vehiclesData: Vehicle[];
    allDriversData: Driver[];
    vehicleTypes: VehicleType[];
    setIsGeneratingPdf: (isGenerating: boolean) => void;
    operatorTimeZone: string;
    currencySign: string;
    canDownload?: boolean;
    canView?: boolean;
};

const CustomerDetailItem = ({ label, value }: CustomerDetail) => (
    <div>
        <Label className="text-base font-normal text-[#737373]">{label}</Label>
        <p className="text-base font-semibold text-black">{value ?? "-"}</p>
    </div>
);

const InfoCard = ({
    title,
    items,
    icon: Icon,
    cols = 2,
    fullWidthLastItem = true,
}: {
    title: string;
    items: CustomerDetail[];
    icon: React.ComponentType<{ className?: string }>;
    cols?: 1 | 2 | 3 | 4;
    fullWidthLastItem?: boolean;
}) => (
    <Card className="flex-1 border-none" style={{ backgroundColor: "#F1F5F9" }}>
        <CardHeader className="flex flex-row items-center gap-2">
            <Icon />
            <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
            <div
                className={`grid grid-cols-1 gap-4 ${cols === 1
                    ? "md:grid-cols-1"
                    : cols === 2
                        ? "md:grid-cols-2"
                        : "md:grid-cols-3"
                    }`}
            >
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

const DetailCard = ({
    title,
    icon: Icon,
    children,
}: {
    title: string;
    icon: React.ComponentType<{ className?: string }>;
    children: React.ReactNode;
}) => (
    <Card className="flex-1 border-none" style={{ backgroundColor: "#F1F5F9" }}>
        <CardHeader className="flex flex-row items-center gap-2">
            <Icon />
            <CardTitle className="text-sm font-medium leading-normal tracking-normal">
                {title}
            </CardTitle>
        </CardHeader>
        <CardContent className="-mt-2">{children}</CardContent>
    </Card>
);

const DriverInfo = ({
    driver,
    allDriversData,
}: {
    driver: MovementDriver;
    allDriversData: any[];
}) => {
    const fullDriver = allDriversData?.find((d) => d.id === driver.id);

    return (
        <div>
            <p className="text-sm font-semibold leading-normal tracking-normal text-[#525252]">
                {fullDriver?.firstName} {fullDriver?.lastName}
            </p>
            <p className="text-sm font-normal">
                {fullDriver?.phoneNumber || "No phone number"}
            </p>
        </div>
    );
};
const VehicleInfo = ({
    vehicle,
    allVehicles,
    vehicleTypes,
    vehicleClasses,
}: {
    vehicle: MovementVehicle;
    allVehicles: Vehicle[];
    vehicleTypes: VehicleType[];
    vehicleClasses: VehicleClass[];
}) => {
    const fullVehicle = allVehicles.find((v) => v.id === vehicle.id);

    // console.log('fullVehicle', fullVehicle)
    if (!fullVehicle) return null;

    const {
        nickname,
        registrationNumber,
        class: vehicleClass,
        type,
        status,
        maxSeats,
        make,
        model,
        fuelType,
        vin,
    } = fullVehicle;

    const classLabel = vehicleClasses.find((c) => c.id === vehicleClass)?.name || vehicleClass;
    const typeLabel = vehicleTypes.find((t) => t.id === type)?.name || type;

    return (
        <div className="text-sm text-gray-700 space-y-0.5 leading-snug">
            {nickname && <p>{nickname || typeLabel || '-'}</p>}
            <p>{registrationNumber || "Unnamed Vehicle"}</p>
            {classLabel && <p>{classLabel}</p>}
            {/* {fuelType && <p>{fuelType}</p>} */}
        </div>
    );
};


const CustomerInfo = ({
    customer,
    customerReference,
}: {
    customer?: { firstName: string; lastName: string; phone?: string };
    customerReference?: string;
}) => {
    if (!customer) return <p className="text-muted-foreground">No customer information</p>;

    return (
        <div>
            <p className="text-sm font-semibold leading-normal tracking-normal text-[#525252]">
                {customer.firstName} {customer.lastName}
            </p>
            {customer.phone && <p className="text-sm font-normal">{customer.phone}</p>}
            {customerReference && (
                <p className="text-sm font-normal">Ref: {customerReference}</p>
            )}
        </div>
    );
};

const generatePDF = async (
    element: HTMLElement | null,
    setIsGenerating?: (isGenerating: boolean) => void
): Promise<void> => {
    return new Promise<void>(async (resolve, reject) => {
        if (!element) {
            reject(new Error('PDF element is null'));
            return;
        }

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'visible';

        try {
            setIsGenerating?.(true);

            // Make sure the element is visible during PDF generation
            const originalDisplay = element.style.display;
            element.style.display = 'block';

            // Create PDF with A4 size
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4'
            });

            // Add CSS to enforce proper page breaks
            const style = document.createElement('style');
            style.innerHTML = `
        .movement-group {
          page-break-after: always;
          margin-bottom: 20mm;
        }
        .movement-content {
          page-break-inside: avoid;
        }
        @media print {
          body {
            margin: 0;
            padding: 0;
          }
          .pdf-page {
            margin: 0;
            padding: 0;
          }
        }
      `;
            element.appendChild(style);

            // Get all movement groups
            const movementGroups = Array.from(element.querySelectorAll('.movement-group')) as HTMLElement[];

            for (const group of movementGroups) {
                // Create a canvas for each movement group
                const canvas = await html2canvas(group, {
                    scale: 2,
                    useCORS: true,
                    allowTaint: true,
                    backgroundColor: '#FFFFFF',
                    logging: true,
                    scrollY: -window.scrollY
                });

                const imgData = canvas.toDataURL('image/png');
                const imgWidth = 190; // A4 width minus margins (210mm - 20mm)
                const imgHeight = (canvas.height * imgWidth) / canvas.width;

                // Calculate how many pages we need for this group
                const pageHeight = 277; // A4 height minus margins (297mm - 20mm)
                let heightLeft = imgHeight;
                let position = 0;

                // Add first page for this group
                pdf.addImage(imgData, 'PNG', 10, 10, imgWidth, imgHeight);
                heightLeft -= pageHeight;

                // Add additional pages if needed for this group
                while (heightLeft >= 0) {
                    position = heightLeft - imgHeight;
                    pdf.addPage();
                    pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
                    heightLeft -= pageHeight;
                }

                // Add a new page for the next group unless it's the last one
                if (group !== movementGroups[movementGroups.length - 1]) {
                    pdf.addPage();
                }
            }

            // Remove the temporary style
            element.removeChild(style);

            pdf.save('dispatch-sheet.pdf');

            // Restore original display state
            element.style.display = originalDisplay;

            resolve();
        } catch (error) {
            console.error('PDF generation error:', error);
            reject(error);
        } finally {
            setIsGenerating?.(false);
            document.body.style.overflow = originalOverflow;
        }
    });
};

const DispatcherPdfTemplate = forwardRef<{ handleGeneratePDF: () => void }, Props>(
    (
        {
            selectedMovements,
            allJobs,
            journeysData,
            operatorData,
            vehicleClasses,
            luggageTypes,
            journeyTypes,
            allDriversData,
            vehiclesData,
            vehicleTypes,
            operatorTimeZone,
            currencySign,
            canDownload = false,
            canView = true,
            setIsGeneratingPdf,
        },
        ref
    ) => {
        // Create internal ref and forward it properly
        const pdfRef = useRef<HTMLDivElement>(null);

        const handleGeneratePDF = () => {
            console.log("DispatcherPdfTemplate.handleGeneratePDF called");
            console.log("selectedMovements:", selectedMovements);
            console.log("pdfRef.current:", pdfRef.current);

            // Wait a bit for DOM to be ready if ref is null
            if (!pdfRef.current) {
                console.log("Waiting for ref to be available...");
                setTimeout(() => {
                    if (!pdfRef.current) {
                        console.error("pdfRef.current is still null after timeout");
                        setIsGeneratingPdf?.(false);
                        return;
                    }
                    // Try again after timeout
                    handleGeneratePDF();
                }, 100);
                return;
            }

            if (!selectedMovements || selectedMovements.length === 0) {
                console.error("No selected movements for PDF");
                setIsGeneratingPdf?.(false);
                return;
            }

            console.log("Starting PDF generation...");
            setIsGeneratingPdf?.(true);

            // Safely access style property with null checks
            const element = pdfRef.current;
            const originalDisplay = element?.style?.display || "none";
            const originalVisibility = element?.style?.visibility || "hidden";

            if (element?.style) {
                element.style.display = "block";
                element.style.visibility = "visible";
            }

            generatePDF(element, setIsGeneratingPdf)
                .then(() => {
                    console.log("PDF generation completed successfully");
                    setIsGeneratingPdf?.(false);
                    if (!canView && element?.style) {
                        element.style.display = originalDisplay;
                        element.style.visibility = originalVisibility;
                    }
                })
                .catch(error => {
                    console.error("PDF generation error:", error);
                    setIsGeneratingPdf?.(false);
                    if (!canView && element?.style) {
                        element.style.display = originalDisplay;
                        element.style.visibility = originalVisibility;
                    }
                });
        };

        useImperativeHandle(ref, () => ({
            handleGeneratePDF
        }));

        // Log ref status after component mounts
        useEffect(() => {
            console.log("DispatcherPdfTemplate mounted, pdfRef.current:", pdfRef.current);
        }, []);

        console.log("DispatcherPdfTemplate render - selectedMovements:", selectedMovements);

        if (!selectedMovements?.length) {
            console.log("No movements selected for rendering");
            return (
                <div className="flex h-full items-center justify-center">
                    <p>No movements selected</p>
                </div>
            );
        }

        const movementPages = selectedMovements.map((movementGroup, groupIndex) => {
            const jobData = allJobs?.find((job: any) => job.id === movementGroup.id);

            if (!jobData) {
                return null;
            }

            return (
                <div
                    key={`group-${movementGroup.id}-${groupIndex}`}
                    className="movement-group"
                    style={{
                        pageBreakAfter: groupIndex < selectedMovements.length - 1 ? 'always' : 'auto',
                        marginBottom: '20px',
                        paddingBottom: '20px'
                    }}
                >
                    {movementGroup.journeys.map((journey, journeyIndex) => {
                        const movement = journey.movement;
                        const fullJourney = journeysData.find((j) => j.id === journey.id);

                        if (!fullJourney) {
                            return null;
                        }

                        const vehicleClassName =
                            vehicleClasses.find((vc) => vc.id === jobData.vehicleClassId)?.name || "-";

                        const luggageTypeName =
                            luggageTypes.find((luggage) => luggage.id === jobData.luggageId)?.name ||
                            "-";

                        const journeyTypeName =
                            journeyTypes.find((journeyType) => journeyType.id === jobData.journeyTypeId)
                                ?.name || "-";

                        const JOURNEY_INFO = [
                            { label: "Type of Journey", value: journeyTypeName },
                            { label: "Vehicle Class", value: vehicleClassName },
                            { label: "Luggage", value: luggageTypeName },
                        ];

                        return (
                            <div
                                key={`${movementGroup.id}-${journey.id}-${movement.id}`}
                                className="movement-content"
                                style={{
                                    pageBreakInside: 'avoid'
                                }}
                            >

                                <div className="movement-section">

                                    <article style={{
                                        backgroundColor: '#F1F5F9',
                                        padding: '1rem',
                                        marginBottom: '1.25rem',
                                    }}>
                                        <p className="text-center font-sans text-lg leading-[100%] font-semibold tracking-[0%] sm:text-xl">
                                            JOB ID: {jobData.prefix || movementGroup.jobId}
                                        </p>
                                    </article>

                                </div>



                                <Card
                                    className="mb-6 flex border-none flex-col gap-6 px-5 pb-6"
                                    style={{ backgroundColor: "#F8FAFC" }}
                                >
                                    <div className="movement-section">

                                        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                                            <DetailCard title="Customer" icon={CustomerIcon}>
                                                <CustomerInfo
                                                    customer={{
                                                        firstName: jobData.customer?.firstName,
                                                        lastName: jobData.customer?.lastName,
                                                        phone: jobData.customer?.phone,
                                                    }}
                                                    customerReference={jobData.customerReference}
                                                />
                                            </DetailCard>

                                            <DetailCard title="Driver Info" icon={DriverIcon}>
                                                {movement.driver.length > 0 ? (
                                                    movement.driver.map((driver) => (
                                                        <DriverInfo
                                                            key={driver.id}
                                                            driver={driver}
                                                            allDriversData={allDriversData}
                                                        />
                                                    ))
                                                ) : (
                                                    <p className="text-muted-foreground">No driver assigned</p>
                                                )}
                                            </DetailCard>

                                            <DetailCard title="Vehicle" icon={VehicleIcon}>
                                                {movement.vehicle.length > 0 ? (
                                                    movement.vehicle.map((vehicle) => (
                                                        <VehicleInfo
                                                            key={vehicle.id}
                                                            vehicle={vehicle}
                                                            allVehicles={vehiclesData}
                                                            vehicleTypes={vehicleTypes}
                                                            vehicleClasses={vehicleClasses}
                                                        />
                                                    ))
                                                ) : (
                                                    <p className="text-muted-foreground">No vehicle assigned</p>
                                                )}
                                            </DetailCard>
                                        </div>
                                    </div>

                                    <div className="movement-section">
                                        <InfoCard
                                            title="Journey Information"
                                            items={JOURNEY_INFO}
                                            icon={JourneyTypeIcon}
                                            cols={3}
                                            fullWidthLastItem={false}
                                        />

                                    </div>


                                    <div className="movement-section">
                                        <div className="">
                                            <CardHeader className="flex flex-row items-center gap-2">
                                                <CardTitle className="text-lg">
                                                    {fullJourney.name || `Movement ${movement.id}`}
                                                </CardTitle>
                                            </CardHeader>

                                            <div className="-mt-2 px-5">
                                                {fullJourney.flightNumber && (
                                                    <Card className="mb-4 border-none bg-gray-50 shadow-none">
                                                        <CustomerDetailItem
                                                            label="Flight Number"
                                                            value={fullJourney.flightNumber.toString()}
                                                        />
                                                    </Card>
                                                )}

                                                <MovementDetailsTable
                                                    collection={fullJourney.collection}
                                                    destination={fullJourney.destination}
                                                    stops={fullJourney.stops}
                                                    returnCollection={fullJourney.returnCollection}
                                                    returnDestination={fullJourney.returnDestination}
                                                    returnStops={fullJourney.returnStops}
                                                    isVehicleToStay={fullJourney.return}
                                                    operatorTimeZone={operatorTimeZone}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </Card>

                            </div>
                        );
                    })}
                </div>
            );
        }).filter(Boolean);

        if (!canView && !canDownload) {
            return null;
        }

        return (
            <div className="min-h-screen rounded-md">
                {canDownload && (
                    <Button
                        onClick={handleGeneratePDF}
                        className="mb-6 bg-blue-600 hover:bg-blue-700 text-white py-3 px-6 rounded-md font-medium text-lg flex items-center justify-center gap-2 print:hidden"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="24"
                            height="24"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                            <polyline points="7 10 12 15 17 10"></polyline>
                            <line x1="12" y1="15" x2="12" y2="3"></line>
                        </svg>
                        Download Dispatch Sheet PDF
                    </Button>
                )}

                <div
                    ref={pdfRef}
                    id="pdf-content"
                    className="pdf-container mx-auto bg-white p-8 shadow-md"
                    style={{
                        display: canView ? "block" : "none",
                        width: '210mm', // A4 width
                        minHeight: '297mm', // A4 height
                        margin: '0 auto',
                    }}
                >
                    {movementPages}
                </div>
                <style jsx global>{`
@media print {
  body, html {
    background: white !important;
    height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  
  body * {
    visibility: hidden;
  }
  
  .pdf-container, .pdf-container * {
    visibility: visible;
  }
  
  .pdf-container {
    position: absolute;
    left: 0;
    top: 0;
    width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    border: none !important;
  }
  
  .movement-group {
    page-break-after: always !important;
    margin-bottom: 0 !important;
    padding-bottom: 20mm !important;
  }
  
  .movement-content {
    page-break-inside: avoid !important;
  }
  
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
`}</style>
            </div>
        );
    }
);

DispatcherPdfTemplate.displayName = "DispatcherPdfTemplate";

export default DispatcherPdfTemplate;