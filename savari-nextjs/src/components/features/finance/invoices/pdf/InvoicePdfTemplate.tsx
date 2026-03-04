"use client";
import { format, isValid, parse } from "date-fns";
import { Building2, Calculator, DollarSign, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Label } from "~/components/ui/label";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks/queries/use-auth";
import type { SettingsData } from "~/lib/validations";
import type { InvoiceCardData, InvoiceTotal } from "~/types/entities/invoices";

// Professional date formatting function
const formatInvoiceDate = (dateValue: any) => {
    try {
        if (!dateValue) return "-";

        let date: Date | null = null;

        if (typeof dateValue === "string") {
            if (dateValue.includes('T')) {
                date = new Date(dateValue);
                if (!isValid(date)) date = null;
            }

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

        if (dateValue instanceof Date && isValid(dateValue)) {
            date = dateValue;
        }

        if (date && isValid(date)) {
            return format(date, "dd/MM/yyyy");
        }

        return "-";
    } catch (error) {
        console.error("Error formatting date:", error);
        return "-";
    }
};

// Professional detail item component
const DetailItem = ({ label, value }: { label: string; value?: string | null }) => (
    <div>
        <Label className="text-base font-normal text-[#737373]">{label}</Label>
        <p className="text-base font-semibold text-black">{value ?? "-"}</p>
    </div>
);

// Professional info card component
const InfoCard = ({
    title,
    items,
    icon: Icon,
    cols = 2,
    fullWidthLastItem = false
}: {
    title: string;
    items: { label: string; value?: string | null }[];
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
                    <DetailItem key={index} {...item} />
                ))}
            </div>

            {fullWidthLastItem && items.length > 0 && (
                <div className="md:col-span-3">
                    <DetailItem {...items[items.length - 1]} />
                </div>
            )}
        </CardContent>
    </Card>
);

// Professional invoice header component
const InvoiceHeader = ({ invoiceData, operatorData }: { invoiceData: any; operatorData: SettingsData | null }) => {
    const customerName = invoiceData.customer
        ? `${invoiceData.customer.firstName || ''} ${invoiceData.customer.lastName || ''}`.trim()
        : '-';

    const customerAddress = invoiceData.customer ? [
        invoiceData.customer.addressLine1,
        invoiceData.customer.addressLine2,
        invoiceData.customer.city,
        invoiceData.customer.postcode,
        invoiceData.customer.country
    ].filter(Boolean).join(', ') : null;

    const businessAddress = invoiceData.business ? [
        invoiceData.business.addressLine1,
        invoiceData.business.addressLine2,
        invoiceData.business.city,
        invoiceData.business.postcode,
        invoiceData.business.country
    ].filter(Boolean).join(', ') : null;

    const operatorAddress = operatorData ? [
        operatorData.address,
        operatorData.city,
        operatorData.postCode,
        operatorData.country
    ].filter(Boolean).join(', ') : null;

    const CUSTOMER_INFO = [
        { label: "Contact Person", value: customerName },
        { label: "Phone", value: invoiceData.customer?.phone },
        { label: "Email", value: invoiceData.customer?.email },
        { label: "Business Name", value: invoiceData.business?.name },
    ];

    // Add customer address only if no business exists
    if (customerAddress && !invoiceData.business?.name) {
        CUSTOMER_INFO.push({ label: "Customer Address", value: customerAddress });
    }

    // Add business address if available
    if (businessAddress) {
        CUSTOMER_INFO.push({ label: "Business Address", value: businessAddress });
    }

    const OPERATOR_INFO = [
        { label: "Registration Number:", value: operatorData?.registrationNo },
        { label: "VAT Number:", value: operatorData?.vatNumber },
        { label: "Email:", value: operatorData?.email },
        { label: "Phone:", value: operatorData?.phone },
        { label: "Address:", value: operatorAddress },
    ];

    return (
        <section>
            <div className="p-4 sm:p-6">
                <div className="flex justify-center my-3 sm:my-0 sm:justify-end mb-4 sm:mb-6">
                    {operatorData?.logoUrl ? (
                        <div className="flex items-center">
                            <img
                                src={operatorData.logoUrl}
                                alt={operatorData.companyName || 'Company logo'}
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

                <article className="flex flex-col-reverse sm:flex-row justify-between gap-6 sm:gap-8 w-full mt-3 sm:mt-0" style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '1.5rem',
                    width: '100%',
                    marginTop: '0.75rem',
                }}>
                    <div className="w-full sm:w-auto">
                        <p className="font-sans font-medium text-base sm:text-lg">
                            <span>Invoice Date:</span> {formatInvoiceDate(invoiceData.invoiceDate)}
                        </p>

                        <p className="font-sans font-semibold text-sm mt-2 sm:mt-0">Customer:</p>

                        <div className="flex flex-col gap-1 mt-1 sm:mt-0">
                            {CUSTOMER_INFO.map((item, index) => (
                                <p key={index} className="text-sm text-neutral-500 font-normal">{item.value ?? "-"}</p>
                            ))}
                        </div>
                    </div>

                    <div className="w-full sm:w-auto text-left sm:text-right">
                        <p className="font-sans font-semibold text-sm">From:</p>

                        <div className="flex flex-col gap-1 mt-1 sm:mt-0">
                            {OPERATOR_INFO.map((item, index) => (
                                <div key={index} className="flex justify-between sm:block">
                                    <p className="text-sm text-neutral-500 font-normal sm:hidden">{item.label}</p>
                                    <p className="text-sm font-semibold text-black text-right">{item.value ?? "-"}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </article>
            </div>
        </section>
    );
};

// Professional invoice items table
const InvoiceItemsTable = ({ items }: { items: any[] }) => {
    const currencySign = useOperatorCurrencySign();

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
                        backgroundColor: "#F1F5F9"
                    }}>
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
                            borderRight: "1px solid #e2e8f0",
                            width: "80px"
                        }}>Qty</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "right",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0",
                            width: "100px"
                        }}>Price</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "center",
                            fontWeight: "500",
                            fontSize: "14px",
                            borderRight: "1px solid #e2e8f0",
                            width: "80px"
                        }}>VAT</th>
                        <th style={{
                            padding: "12px 16px",
                            textAlign: "right",
                            fontWeight: "500",
                            fontSize: "14px",
                            width: "100px"
                        }}>Total</th>
                    </tr>
                </thead>
                <tbody>
                    {items.map((item, index) => (
                        <tr key={index} style={{
                            borderBottom: index === items.length - 1 ? "none" : "1px solid #f1f5f9"
                        }}>
                            <td style={{
                                padding: "12px 16px",
                                borderRight: "1px solid #f1f5f9",
                                fontSize: "14px"
                            }}>
                                <div style={{ fontWeight: "500", marginBottom: "4px" }}>
                                    {item.description}
                                </div>
                                {item.jobId && (
                                    <div style={{ fontSize: "12px", color: "#6b7280" }}>
                                        Job ID: {item.jobId}
                                    </div>
                                )}
                            </td>
                            <td style={{
                                padding: "12px 16px",
                                textAlign: "center",
                                borderRight: "1px solid #f1f5f9",
                                fontSize: "14px"
                            }}>
                                {item.quantity || item.qty || 1}
                            </td>
                            <td style={{
                                padding: "12px 16px",
                                textAlign: "right",
                                borderRight: "1px solid #f1f5f9",
                                fontSize: "14px"
                            }}>
                                {currencySign}{((item.unitCost || item.price || 0) / 100).toFixed(2)}
                            </td>
                            <td style={{
                                padding: "12px 16px",
                                textAlign: "center",
                                borderRight: "1px solid #f1f5f9",
                                fontSize: "14px"
                            }}>
                                {item.vatPercent || item.vat || 0}%
                            </td>
                            <td style={{
                                padding: "12px 16px",
                                textAlign: "right",
                                fontSize: "14px",
                                fontWeight: "500"
                            }}>
                                {currencySign}{((item.totalAmount || item.total || 0) / 100).toFixed(2)}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

// Professional totals section
const InvoiceTotalsSection = ({ totals }: { totals: InvoiceTotal[] }) => {
    const currencySign = useOperatorCurrencySign();

    return (
        <div style={{ marginTop: "30px", display: "flex", justifyContent: "flex-end" }}>
            <div style={{ width: "400px" }}>
                {totals.map((item, index) => {
                    if (item.type === 'deposit-due' && item.amount <= 0) {
                        return null;
                    }

                    const isPayment = item.type === 'payment';
                    const isTotal = item.type === 'total';
                    const isOutstanding = item.type === 'outstanding';
                    const isDepositDue = item.type === 'deposit-due';

                    return (
                        <div
                            key={index}
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                marginBottom: "8px",
                                paddingBottom: isTotal ? "8px" : "4px",
                                borderBottom: isTotal ? "2px solid #e2e8f0" : "none",
                                fontWeight: isTotal || isOutstanding ? "600" : "400",
                                fontSize: isTotal || isOutstanding ? "16px" : "14px",
                                color: isDepositDue ? "#dc2626" : isOutstanding ? "#ea580c" : "#000",
                                backgroundColor: isOutstanding ? "#fff7ed" : "transparent",
                                padding: isOutstanding ? "8px 12px" : "0",
                                borderRadius: isOutstanding ? "6px" : "0",
                            }}
                        >
                            <div style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "8px"
                            }}>
                                <span>
                                    {isPayment ? `Less: ${item.modeOfPayment} Payment` : item.label}
                                </span>
                                {item.paymentDate && (
                                    <span style={{ fontSize: "12px", color: "#6b7280" }}>
                                        ({item.paymentDate})
                                    </span>
                                )}
                            </div>
                            <span>
                                {currencySign}{isPayment ? `-${item.amount.toFixed(2)}` : item.amount.toFixed(2)}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

// Professional bank details and notes section
const BankDetailsSection = ({ operatorData, notes }: { operatorData?: SettingsData; notes?: string }) => {
    const BANK_DETAILS = [
        { label: "Bank Details", value: operatorData?.bankDetails },
        { label: "Company Name", value: operatorData?.companyName },
        { label: "Registration Number", value: operatorData?.registrationNo },
        { label: "VAT Number", value: operatorData?.vatNumber },
    ].filter(item => item.value) as { label: string; value: string }[];

    return (
        <div className="mt-8 space-y-6">
            {BANK_DETAILS.length > 0 && (
                <InfoCard
                    title="Bank Details"
                    items={BANK_DETAILS}
                    icon={Building2}
                    cols={2}
                />
            )}

            {notes && (
                <InfoCard
                    title="Notes"
                    items={[{ label: "Additional Information", value: notes }]}
                    icon={FileText}
                    cols={1}
                />
            )}
        </div>
    );
};

// Main invoice template component
interface Props {
    invoiceData: InvoiceCardData & {
        items?: any[];
        customer?: any;
        business?: any;
        invoiceNumber?: string;
        status?: string;
        requiredDeposit?: boolean;
        purchaseOrderNumber?: string;
        id?: string | number;
    };
    operatorData: SettingsData | null;
}

export const InvoicePdfTemplate = ({ invoiceData, operatorData }: Props) => {
    const operatorTimeZone = useOperatorTimezone();
    const currencySign = useOperatorCurrencySign();

    if (!invoiceData) {
        return (
            <div style={{ padding: "20px", textAlign: "center" }}>
                <p>Loading invoice data...</p>
            </div>
        );
    }

    const items = invoiceData.items || [];
    const subTotal = items.reduce((sum, item) => sum + ((item.totalAmount || item.total || 0) / 100), 0);

    // Group VAT amounts
    const vatGroups: { [key: string]: number } = {};
    items.forEach(item => {
        const vatPercent = item.vatPercent || item.vat || 0;
        const itemTotal = (item.totalAmount || item.total || 0) / 100; // Convert from pence to pounds
        const vatAmount = (itemTotal * vatPercent) / (100 + vatPercent);

        if (vatPercent > 0) {
            if (!vatGroups[vatPercent]) vatGroups[vatPercent] = 0;
            vatGroups[vatPercent] += vatAmount;
        }
    });

    const totalVat = Object.values(vatGroups).reduce((sum, vat) => sum + vat, 0);
    const calculatedTotals: InvoiceTotal[] = [
        { label: "Sub Total", amount: subTotal - totalVat, type: "normal" },
        ...Object.entries(vatGroups).map(([percent, amount]) => ({
            label: `VAT (${percent}%)`,
            amount,
            type: "vat" as const
        })),
        { label: "Total", amount: subTotal, type: "total" },
    ];

    // Invoice information for the info card
    const INVOICE_INFO: { label: string; value?: string | null }[] = [
        { label: "Invoice Number", value: invoiceData.invoiceNumber || invoiceData.id?.toString() },
        { label: "Invoice Date", value: formatInvoiceDate(invoiceData.invoiceDate) },
        { label: "Due Date", value: formatInvoiceDate(invoiceData.dueDate) },
        { label: "Status", value: invoiceData.status },
        { label: "Deposit Required", value: invoiceData.requiredDeposit ? "Yes" : "No" },
        { label: "Purchase Order", value: invoiceData.purchaseOrderNumber },
    ].filter(item => item.value);

    return (
        <div
            id="pdf-content"
            className="pdf-container mx-auto bg-white"
            style={{
                fontSize: "14px",
                width: "210mm",
                minHeight: "297mm",
                boxSizing: "border-box",
                margin: "0 auto",
            }}
        >
            {/* Professional colored header */}
            <article className="bg-[#F1F5F9] px-4 py-4 sm:px-6">
                <p className="text-center font-sans text-lg leading-[100%] font-semibold tracking-[0%] sm:text-xl">
                    INVOICE-{invoiceData.invoiceNumber || invoiceData.id}
                </p>
            </article>

            {/* Professional header with customer and operator info */}
            <InvoiceHeader invoiceData={invoiceData} operatorData={operatorData} />

            <div className="mb-6 flex flex-col gap-6 px-5 pb-6">
                {/* Invoice details card */}
                <InfoCard
                    title="Invoice Information"
                    items={INVOICE_INFO}
                    icon={FileText}
                    cols={3}
                />

                {/* Invoice items table */}
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <Calculator className="h-5 w-5 text-black" />
                        <h3 className="text-lg font-semibold">Invoice Items</h3>
                    </div>
                    <InvoiceItemsTable items={items} />
                </div>

                {/* Professional totals section */}
                <div>
                    <div className="flex items-center gap-2 mb-4">
                        <DollarSign className="h-5 w-5 text-black" />
                        <h3 className="text-lg font-semibold">Invoice Summary</h3>
                    </div>
                    <InvoiceTotalsSection totals={calculatedTotals} />
                </div>

                {/* Bank details and notes */}
                <BankDetailsSection operatorData={operatorData || undefined} notes={invoiceData.notes} />
            </div>
        </div>
    );
};
