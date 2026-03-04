"use client";

import type { InvoiceCardProps } from "~/types/entities/invoices";

export function InvoiceCard2({ invoiceData, operatorData, showOnlyLogo = false }: InvoiceCardProps) {
    // const {
    //     contactName,
    //     phoneNumber,
    //     registrationNumber,
    //     vatNumber,
    //     address,
    //     logoSrc = "/SavariLogo.svg", // Keeping only logo default as fallback
    // } = invoiceData;

    const formattedAddress = operatorData ? [
        operatorData.address,
        operatorData.city,
        operatorData.postCode,
        operatorData.country
    ].filter(Boolean).join(', ') : null;

    const OPERATOR_INFO = [
        { label: "Registration Number:", value: operatorData?.registrationNo ?? '-' },
        { label: "VAT Number:", value: operatorData?.vatNumber ?? '-' },
        // { label: "Phone:", value: operator?.phone },
        { label: "Email:", value: operatorData?.email ?? '-' },
        { label: "Address:", value: formattedAddress ?? '-' },
    ];

    return (
        <div className="flex flex-col items-end p-4">
            {/* Logo at top right */}
            <div className="flex justify-center my-3 sm:my-0 sm:justify-end mb-4 sm:mb-6">
                {operatorData?.logoUrl ? (
                    <div className="flex items-center">
                        <img
                            src={operatorData.logoUrl}
                            alt={operatorData?.companyName || 'Company logo'}
                            className="h-36 w-auto object-contain"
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
                    <div className="h-36 w-36 rounded-full bg-gray-200 flex items-center justify-center">
                        <span className="text-4xl font-semibold">
                            {operatorData?.companyName?.charAt(0).toUpperCase() || 'O'}{operatorData?.companyName?.charAt(1).toUpperCase() || ''}
                        </span>
                    </div>
                )}
            </div>

            {/* Contact info - only shown if showOnlyLogo is false */}
            {!showOnlyLogo && (
                <>
                    <div className="w-full sm:w-auto sm:flex sm:flex-col sm:items-end sm:gap-2">
                        <div className="text-left sm:text-right mb-2 sm:mb-0">
                            <p className="font-sans font-bold text-base leading-normal">
                                {operatorData?.companyName ?? '-'}
                            </p>
                            <p className="font-sans font-semibold text-base text-[#A3A3A3]">
                                {operatorData?.phone ?? '-'}
                            </p>
                        </div>

                        <div className="w-full sm:min-w-[260px] sm:max-w-[320px]">
                            {OPERATOR_INFO.map((item, index) => (
                                <OperatorDetailItem
                                    key={index}
                                    label={item.label}
                                    value={item.value}
                                />
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}


const OperatorDetailItem = ({ label, value }: { label: string; value: string | null | undefined }) => (
    <div className="flex justify-between">
        <p className="text-sm text-neutral-500 font-normal">{label}</p>
        <p className="text-sm font-semibold text-black text-right">{value ?? "-"}</p>
    </div>
);

export default InvoiceCard2;