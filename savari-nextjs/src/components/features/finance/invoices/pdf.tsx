"use client";

import { format, isValid, parse } from "date-fns"; // Add these imports
import html2canvas from "html2canvas-pro";
import { jsPDF } from "jspdf";
import { forwardRef, useImperativeHandle, useRef } from "react";
import Stripe from "~/components/Icons/Stripe";
import Wonderful from "~/components/Icons/Wonderful";
import { Button } from "~/components/ui/button";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import type { SettingsData as OperatorSettings } from "~/lib/validations";
import type { InvoiceCardData, InvoiceTableItem, InvoiceTotal } from "~/types/entities/invoices";

// Update the date formatting function to handle all date formats and display in the desired format
const formatInvoiceDate = (dateValue: any) => {
    try {
        // Handle undefined or null
        if (!dateValue) return "-";

        let date: Date | null = null;

        // If it's a string, try to parse it
        if (typeof dateValue === "string") {
            // Handle ISO format (2025-12-24T00:00:00.000Z)
            if (dateValue.includes('T')) {
                date = new Date(dateValue);
                if (!isValid(date)) date = null;
            }

            // Try parsing with different formats
            if (!date) {
                const formats = ["dd/MM/yy", "dd/MM/yyyy", "yyyy-MM-dd"];
                for (const dateFormat of formats) {
                    const parsedDate = parse(dateValue, dateFormat, new Date());
                    if (isValid(parsedDate)) {
                        date = parsedDate;
                        break;
                    }
                }
            }
        }

        // If it's a Date object
        if (dateValue instanceof Date && isValid(dateValue)) {
            date = dateValue;
        }

        // Format the date if we have a valid date object
        if (date && isValid(date)) {
            // Format as "Thursday, 10 July 2025, 16:00"
            return format(date, "EEEE, d MMMM yyyy, HH:mm");
        }

        return dateValue || "-"; // Return original value if we couldn't parse it
    } catch (error) {
        return "-";
    }
};

const CustomerDetailItem = ({ label, value }: { label: string; value?: string | null }) => (
    <div style={{ marginBottom: "0px", display: "flex", alignItems: "baseline", gap: "20px" }}>
        <span style={{
            color: "var(--base-foreground, #0A0A0A)",
            fontFamily: "var(--font-font-sans, Geist)",
            fontSize: "var(--text-sm-font-size, 14px)",
            fontStyle: "normal",
            fontWeight: "var(--font-weight-medium, 500)",
            lineHeight: "100%"
        }}>
            {label}
        </span>
        <p style={{
            overflow: "hidden",
            color: "var(--base-accent-foreground, #171717)",
            textOverflow: "ellipsis",
            fontFamily: "var(--font-font-sans, Geist)",
            fontSize: "var(--text-sm-font-size, 14px)",
            fontStyle: "normal",
            fontWeight: "var(--font-weight-normal, 400)",
            lineHeight: "var(--text-sm-line-height, 20px)",
            marginTop: "2px"
        }}>
            {value ?? "-"}
        </p>
    </div>
);

interface InvoiceHeaderProps {
    invoiceData: InvoiceCardData;
    invoiceId: string;
    logoSrc: string;
    operatorData?: OperatorSettings;
}

export function InvoiceHeader({ invoiceData, invoiceId, logoSrc, operatorData }: InvoiceHeaderProps) {
    return (
        <section id="invoice-header">
            {/* Top centered invoice number */}
            <div className="border rounded-md p-4 mb-4 bg-slate-100 flex justify-center items-center">
                <p style={{ fontWeight: "500", fontSize: "16px" }}>
                    {invoiceData.invoiceNumber || `INV-${invoiceId}`}
                </p>
            </div>

            <article
                style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    width: "100%",
                }}
            >
                {/* Left: Customer Details */}
                <div style={{
                    width: "50%"
                }}>
                    <CustomerDetailItem label="Customer Name" value={invoiceData.customerName} />
                    <CustomerDetailItem label="Business Name" value={invoiceData.businessName} />
                    <CustomerDetailItem
                        label="Invoice Date"
                        value={formatInvoiceDate(invoiceData.invoiceDate)}
                    />
                    <CustomerDetailItem
                        label="Due Date"
                        value={formatInvoiceDate(invoiceData.dueDate)}
                    />
                    <CustomerDetailItem
                        label="Deposit Required"
                        value={invoiceData.depositRequired ? "Yes" : "No"}
                    />
                    {invoiceData.depositRequired && (
                        <CustomerDetailItem
                            label="Deposit Due Date"
                            value={formatInvoiceDate(invoiceData.depositDueDate)}
                        />
                    )}
                    <CustomerDetailItem label="PO Number" value={invoiceData.poNumber} />
                </div>

                {/* Right: Contact info with Logo */}
                <div style={{ width: "45%" }}>
                    <div className="flex justify-center my-3 sm:my-0 sm:justify-end mb-4 sm:mb-6">
                        {logoSrc ? (
                            <div className="flex items-center">
                                <img
                                    src={logoSrc}
                                    alt={operatorData?.companyName || 'Company logo'}
                                    className="h-16 w-auto object-contain"
                                    onError={(e) => {
                                        const target = e.target as HTMLImageElement;
                                        target.onerror = null;
                                        target.style.display = 'none';

                                        const fallback = document.createElement('div');
                                        fallback.className =
                                            'h-16 w-16 rounded-full bg-gray-100 text-gray-600 flex items-center justify-center text-xl font-semibold border';
                                        fallback.textContent = operatorData?.companyName?.charAt(0).toUpperCase() || 'O';

                                        target.parentNode?.insertBefore(fallback, target.nextSibling);
                                    }}
                                />
                            </div>
                        ) : (
                            <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center">
                                <span className="text-xl font-semibold">
                                    {operatorData?.companyName?.charAt(0).toUpperCase() || 'O'}
                                </span>
                            </div>
                        )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                        <div style={{ marginBottom: "8px", textAlign: "right" }}>
                            <p style={{
                                overflow: "hidden",
                                color: "#000",
                                textAlign: "right",
                                textOverflow: "ellipsis",
                                fontFamily: "var(--font-font-sans, Geist)",
                                fontSize: "16px",
                                fontStyle: "normal",
                                fontWeight: "700",
                                lineHeight: "24px"
                            }}>
                                {operatorData?.companyName}
                            </p>
                            <p style={{
                                overflow: "hidden",
                                color: "#A3A3A3",
                                textAlign: "right",
                                textOverflow: "ellipsis",
                                fontFamily: "var(--font-font-sans, Geist)",
                                fontSize: "16px",
                                fontStyle: "normal",
                                fontWeight: "600",
                                lineHeight: "24px"
                            }}>
                                {operatorData?.phone}
                            </p>
                        </div>
                        <div>
                            <div style={{ marginBottom: "8px", textAlign: "right" }}>
                                <div style={{ display: "table", marginLeft: "auto" }}>
                                    <div style={{ display: "table-row" }}>
                                        <span style={{ display: "table-cell", textAlign: "right", paddingRight: "20px", color: "#525252" }}>Registration Number</span>
                                        <span style={{ display: "table-cell", textAlign: "right", fontWeight: "600" }}>{invoiceData.registrationNumber || operatorData?.registrationNo}</span>
                                    </div>
                                    <div style={{ display: "table-row" }}>
                                        <span style={{ display: "table-cell", textAlign: "right", paddingRight: "20px", color: "#525252" }}>VAT Number</span>
                                        <span style={{ display: "table-cell", textAlign: "right", fontWeight: "600" }}>{invoiceData.vatNumber || operatorData?.vatNumber}</span>
                                    </div>
                                    <div style={{ display: "table-row" }}>
                                        <span style={{ display: "table-cell", textAlign: "right", paddingRight: "20px", color: "#525252" }}>Address</span>
                                        <span style={{ display: "table-cell", textAlign: "right", fontWeight: "600" }}>{invoiceData.address || operatorData?.address}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </article>
        </section >
    );
}

// Update the InvoiceItemsTable component to match the design in the image
const InvoiceItemsTable = ({ items }: { items: InvoiceTableItem[] }) => {
    return (
        <div style={{ marginTop: "20px" }}>
            <table style={{
                width: "100%",
                borderCollapse: "collapse",
                backgroundColor: "#FFFFFF",
                borderRadius: "4px",
                overflow: "hidden"
            }}>
                <thead>
                    <tr style={{
                        borderBottom: "1px solid #e2e8f0",
                        backgroundColor: "#F9FAFB"
                    }}>
                        <th style={{
                            padding: "8px 16px", // Reduce from 12px to 8px
                            textAlign: "left",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0"
                        }}>Job ID</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "left",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0"
                        }}>Description</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "center",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0"
                        }}>Qty</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "right",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0"
                        }}>Price</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "right",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0"
                        }}>VAT %</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "right",
                            fontWeight: "500",
                            fontSize: "14px"
                        }}>Total</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((item, index) => {
                        // Create a date for display - using current date if not available
                        // This ensures we always show a date under the Job ID
                        const jobDate = item.dateTime

                        return (
                            <tr key={index} style={{
                                borderBottom: "1px solid #e2e8f0",
                                backgroundColor: index % 2 === 0 ? "#FFFFFF" : "#F9FAFB"
                            }}>
                                <td style={{
                                    padding: "8px 16px", // Reduce from 12px to 8px
                                    textAlign: "left",
                                    fontSize: "14px",
                                    borderRight: "1px solid #e2e8f0",
                                    verticalAlign: "top"
                                }}>
                                    <div style={{ fontWeight: "500" }}>{item.jobId}</div>
                                    <div style={{
                                        color: "#71717A",
                                        fontSize: "12px",
                                        marginTop: "4px"
                                    }}>
                                        {formatInvoiceDate(jobDate)}
                                    </div>
                                </td>
                                <td style={{
                                    padding: "12px 16px",
                                    textAlign: "left",
                                    fontSize: "14px",
                                    borderRight: "1px solid #e2e8f0"
                                }}>
                                    <div style={{
                                        maxHeight: "80px",
                                        overflow: "hidden",
                                        textOverflow: "ellipsis",
                                        wordWrap: "break-word",
                                        wordBreak: "break-word",
                                        maxWidth: "300px"
                                    }}>
                                        {item.description}
                                    </div>
                                </td>
                                <td style={{
                                    padding: "12px 16px",
                                    textAlign: "center",
                                    fontSize: "14px",
                                    borderRight: "1px solid #e2e8f0"
                                }}>
                                    {item.qty || 1}
                                </td>
                                <td style={{
                                    padding: "12px 16px",
                                    textAlign: "right",
                                    fontSize: "14px",
                                    borderRight: "1px solid #e2e8f0"
                                }}>
                                    {typeof item.price === 'number' ?
                                        item.price.toFixed(2) :
                                        item.price || '0.00'
                                    }
                                </td>
                                <td style={{
                                    padding: "12px 16px",
                                    textAlign: "right",
                                    fontSize: "14px",
                                    borderRight: "1px solid #e2e8f0"
                                }}>
                                    {item.vatPercent || 20}
                                </td>
                                <td style={{
                                    padding: "12px 16px",
                                    textAlign: "right",
                                    fontSize: "14px"
                                }}>
                                    {typeof item.total === 'number' ?
                                        item.total.toFixed(2) :
                                        item.total || '0.00'
                                    }
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

// Update the InvoiceTotalsSection to match InvoicePdfTemplate
const InvoiceTotalsSection = ({ totals, operatorData }: { totals: InvoiceTotal[], operatorData?: OperatorSettings }) => {
    // Move hook call to top level
    const currencySign = useOperatorCurrencySign();

    return (
        <div style={{ marginTop: "20px", display: "flex", justifyContent: "space-between" }}>
            <div style={{ width: "45%" }}>
                {operatorData?.bankDetails && (
                    <div>
                        <p>{operatorData.bankDetails}</p>
                    </div>
                )}

            </div>

            <div style={{ width: "45%" }}>
                {totals.map((item, index) => {
                    // Skip rendering deposit-due items with amount of 0
                    if ((item.type === 'deposit-due' || item.type === 'deposit') &&
                        Number(item.amount) === 0) {
                        return null;
                    }

                    return (
                        <div
                            key={index}
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                marginBottom: "4px",
                                borderTop: item.type === 'total' ? "1px solid #e2e8f0" : "none",
                                paddingTop: item.type === 'total' ? "8px" : "0",
                                marginTop: item.type === 'total' ? "8px" : "0",
                            }}
                        >
                            <div style={{
                                fontSize: "14px",
                                color: (item.type === 'deposit' || item.type === 'deposit-due') ? "#ff0000" : "#000",
                                fontWeight: item.type === 'total' ? "500" : "400",
                                display: "flex",
                                alignItems: "center",
                                gap: "4px"
                            }}>
                                {item.type === 'payment' ? (
                                    <>
                                        <span style={{ color: "#16a34a" }}>Less:</span>
                                        <span style={{ color: "#3b82f6" }}>
                                            {item.label.substring(item.label.indexOf(":") + 1).trim()}
                                        </span>
                                    </>
                                ) : (
                                    item.label
                                )}
                                {item.dueDate && formatInvoiceDate(item.dueDate) !== "-" &&
                                    item.type !== 'deposit' && item.type !== 'deposit-due' &&
                                    !item.label.includes("(") && (
                                        <span style={{
                                            fontSize: "12px",
                                            color: (item.type as string === 'deposit' || item.type as string === 'deposit-due') ? "#ff0000" : "#666"
                                        }}>
                                            (By {formatInvoiceDate(item.dueDate)})
                                        </span>
                                    )}
                            </div>
                            <span style={{
                                fontSize: "14px",
                                color: (item.type === 'deposit' || item.type === 'deposit-due') ? "#ff0000" : "#000",
                                fontWeight: item.type === 'total' ? "500" : "400",
                                textAlign: "right"
                            }}>
                                {currencySign}{item.type === 'payment' ? '-' : ''}{item.amount}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// Update the BankDetailsSection to match InvoicePdfTemplate
const BankDetailsSection = ({ notes, operatorData }: { notes?: string; operatorData?: OperatorSettings }) => (
    <div style={{ marginTop: "20px", borderTop: "1px solid #e2e8f0", paddingTop: "10px", display: "flex", justifyContent: "space-between" }}>
        <div style={{ width: "50%" }}>

            <div style={{ marginTop: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
                <Stripe />
                <Wonderful />
            </div>
            <p style={{ fontSize: "13px", color: "#635BFF" }}>View and pay online now</p>
        </div>

        <div style={{ width: "45%" }}>
            <p style={{ fontWeight: "500", marginBottom: "8px" }}>Notes</p>
            <p style={{ marginBottom: "4px", fontSize: "14px" }}>
                {notes}
            </p>
        </div>
    </div>
);

const generatePDF = async (element: HTMLElement | null): Promise<void> => {
    return new Promise<void>(async (resolve, reject) => {
        if (!element) {
            reject(new Error('PDF element is null'));
            return;
        }

        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = 'visible';

        try {
            // Make sure the element is visible during PDF generation
            const originalDisplay = element.style.display;
            element.style.display = 'block';

            // Update the PDF generation settings
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'a4',
                compress: true
            });

            // Improve the html2canvas settings
            const canvas = await html2canvas(element, {
                scale: 2,
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#FFFFFF',
                logging: false,
                windowWidth: element.scrollWidth,
                windowHeight: element.scrollHeight
            });


            // Calculate dimensions
            const imgData = canvas.toDataURL('image/png');
            const imgWidth = 210; // A4 width in mm
            const pageHeight = 297; // A4 height in mm
            const imgHeight = (canvas.height * imgWidth) / canvas.width;

            // Add image to single page - remove multi-page logic
            pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, Math.min(imgHeight, pageHeight));

            pdf.save('invoice-details.pdf');

            // Restore original display state
            element.style.display = originalDisplay;

            resolve();
        } catch (error) {
            alert('Failed to generate PDF. Please try again.');
            reject(error);
        } finally {
            document.body.style.overflow = originalOverflow;
        }
    });
};

interface InvoicePDFProps {
    invoiceData: InvoiceCardData;
    logoSrc: string;
    invoiceItems: InvoiceTableItem[];
    invoiceTotals: InvoiceTotal[];
    invoiceId: string;
    notes?: string;
    canDownload?: boolean; // New prop
    canView?: boolean; // New prop
    operatorData?: OperatorSettings;
}

// Convert to forwardRef to expose handleGeneratePDF method
const InvoicePDF = forwardRef<{ handleGeneratePDF: () => void }, InvoicePDFProps>(({
    invoiceData,
    logoSrc,
    invoiceItems,
    invoiceTotals,
    invoiceId,
    notes,
    canDownload = false,
    canView = true,
    operatorData
}, ref) => {
    const pdfRef = useRef<HTMLDivElement>(null);


    const handleGeneratePDF = () => {
        if (!pdfRef.current) {
            return;
        }

        // Make sure the PDF content is visible during generation
        const originalDisplay = pdfRef.current.style.display;
        pdfRef.current.style.display = "block";

        // Generate the PDF
        generatePDF(pdfRef.current)
            .then(() => {
                // Restore original display state
                if (!canView) {
                    pdfRef.current!.style.display = originalDisplay;
                }
            })
            .catch(error => {
                // Restore original display state
                if (!canView) {
                    pdfRef.current!.style.display = originalDisplay;
                }
            });
    };

    // Expose the handleGeneratePDF method to parent components
    useImperativeHandle(ref, () => ({
        handleGeneratePDF
    }));

    // If neither view nor download is allowed, return null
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
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                        <polyline points="7 10 12 15 17 10"></polyline>
                        <line x1="12" y1="15" x2="12" y2="3"></line>
                    </svg>
                    Download Invoice PDF
                </Button>
            )}

            <div
                ref={pdfRef}
                id="pdf-content"
                className="pdf-container mx-auto bg-white"
                style={{
                    fontSize: "14px",
                    width: "210mm",
                    maxHeight: "297mm", // Change minHeight to maxHeight
                    boxSizing: "border-box",
                    padding: "0",
                    margin: "0 auto",
                    display: canView ? "block" : "none"
                }}
            >
                <article className="p-4">
                    <InvoiceHeader invoiceData={invoiceData} invoiceId={invoiceId} logoSrc={logoSrc} operatorData={operatorData} />
                    <InvoiceItemsTable items={invoiceItems} />
                    <InvoiceTotalsSection totals={invoiceTotals} operatorData={operatorData} />
                    <BankDetailsSection notes={notes} operatorData={operatorData} />
                </article>
            </div>

            <style jsx global>{`
                @media print {
                    body, html {
                        height: auto !important;
                        margin: 0 !important;
                        padding: 0 !important;
                    }
                    
                    body * {
                        visibility: hidden;
                    }
                    
                    .pdf-container, .pdf-container * {
                        visibility: visible;
                        height: auto !important;
                        overflow: visible !important;
                    }
                    
                    .pdf-container {
                        position: absolute !important;
                        top: 0 !important;
                        left: 0 !important;
                        width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important; // Remove the 20px padding
                        box-shadow: none !important;
                        border: none !important;
                    }
                    
                    /* Ensure tables break properly */
                    table {
                        page-break-inside: auto !important;
                    }
                    
                    tr {
                        page-break-inside: avoid !important;
                        page-break-after: auto !important;
                    }
                    
                    /* Force background colors to print */
                    * {
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                }
            `}</style>
        </div>
    );
});

// Add display name
InvoicePDF.displayName = "InvoicePDF";

export default InvoicePDF; 