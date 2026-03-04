"use client";

import { Building2, MapPin, Phone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import type { InvoiceCardProps } from "~/types/entities/invoices";

export function InvoiceCard({ invoiceData, operatorData, showOnlyLogo = false }: InvoiceCardProps) {
    const {
        contactName,
        phoneNumber,
        registrationNumber,
        vatNumber,
        address,
    } = invoiceData;

    // If showOnlyLogo is true, we'll return a minimal card since logo is removed
    if (showOnlyLogo) {
        return (
            <Card className="shadow-sm border border-gray-200 bg-white">
                <CardContent className="p-6">
                    <div className="text-center text-gray-500">
                        <Building2 className="h-8 w-8 mx-auto mb-2" />
                        <p className="text-sm">Company Information</p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="shadow-sm border border-gray-200 bg-white">
            <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                    <Building2 className="h-5 w-5 text-blue-600" />
                    Company Details
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Contact Person */}
                {contactName && (
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-medium text-gray-500">Contact Person</span>
                        </div>
                        <p className="font-semibold text-gray-900">{contactName}</p>
                        {phoneNumber && (
                            <div className="flex items-center gap-2 mt-1">
                                <Phone className="h-4 w-4 text-gray-400" />
                                <span className="text-sm text-gray-600">{phoneNumber}</span>
                            </div>
                        )}
                    </div>
                )}

                {(contactName && (registrationNumber || vatNumber || address)) && (
                    <Separator />
                )}

                {/* Company Details */}
                <div className="space-y-3">
                    {registrationNumber && (
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <Building2 className="h-4 w-4 text-gray-400" />
                                <span className="text-sm text-gray-500">Registration Number</span>
                            </div>
                            <p className="font-medium text-gray-900">{registrationNumber}</p>
                        </div>
                    )}

                    {vatNumber && (
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-mono bg-blue-100 text-blue-700 px-2 py-1 rounded text-xs">VAT</span>
                                <span className="text-sm text-gray-500">VAT Number</span>
                            </div>
                            <p className="font-medium text-gray-900">{vatNumber}</p>
                        </div>
                    )}

                    {address && (
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <MapPin className="h-4 w-4 text-gray-400" />
                                <span className="text-sm text-gray-500">Address</span>
                            </div>
                            <p className="font-medium text-gray-900 leading-relaxed">
                                {address}
                            </p>
                        </div>
                    )}
                </div>

                {/* Show message if no company details */}
                {!contactName && !registrationNumber && !vatNumber && !address && (
                    <div className="text-center py-4 text-gray-500">
                        <Building2 className="h-8 w-8 mx-auto mb-2" />
                        <p className="text-sm">No company details available</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export default InvoiceCard;