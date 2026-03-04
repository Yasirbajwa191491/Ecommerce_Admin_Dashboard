"use client";

import { Edit, Loader2, User } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Label } from "~/components/ui/label";
import { useBusiness } from "~/hooks/queries/use-businesses";
import { useCustomer } from "~/hooks/queries/use-customers";
import QuoteFrame from "~/icons/deadstates/QuoteFrame";
import type { Customer } from "~/types";

interface Props {
    customerId: string;
    onEditCustomer?: (customer: Customer) => void;
}

export function CustomerDetailsCard({ customerId, onEditCustomer }: Props) {
    const { data: customer, isLoading: isLoadingCustomer } = useCustomer(customerId);
    const { data: business, isLoading: isLoadingBusiness } = useBusiness(customer?.businessId);

    if (!customerId) {
        return (
            <Card className="bg-[#F8FAFC] h-[350px] flex items-center justify-center">
                <CardContent className="text-center p-6">
                    <div className="flex flex-col items-center justify-center space-y-4">
                        <QuoteFrame className="text-gray-400" />
                        <h2 className="text-lg font-semibold text-gray-800">NO CUSTOMER</h2>
                        <p className="text-muted-foreground text-sm">
                            Please choose a customer to view details.
                        </p>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="bg-[#F8FAFC] h-fit">
            <CardHeader className="flex flex-row justify-between items-center gap-2">
                <div className="flex flex-row items-center gap-2">
                    <User className="h-5 w-5 text-black" />
                    <CardTitle className="text-lg">Customer Details</CardTitle>

                </div>

                {onEditCustomer && customer && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEditCustomer(customer)}
                        className="flex items-center gap-2"
                    >
                        <Edit className="h-4 w-4" />
                        Edit Customer
                    </Button>
                )}


            </CardHeader>
            <CardContent>
                {isLoadingCustomer ? (
                    <div className="flex justify-center items-center h-32">
                        <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                ) : (
                    <>
                        <article className="grid grid-cols-2 gap-5">
                            <CustomerDetailItem
                                label="Customer Name"
                                value={customer ? `${customer.firstName} ${customer.lastName}` : ''}
                            />
                            <CustomerDetailItem
                                label="Customer Phone"
                                value={customer?.phone ?? ''}
                            />
                            <CustomerDetailItem
                                label="Customer Email"
                                value={customer?.email ?? ''}
                            />
                        </article>

                        <section className="mt-6">
                            <div className="flex items-center justify-between gap-2 mb-4">
                                <CardTitle className="text-lg">Company Details</CardTitle>


                            </div>
                            {isLoadingBusiness ? (
                                <Loader2 className="h-5 w-5 animate-spin" />
                            ) : (
                                <>
                                    <article className="grid grid-cols-3 gap-5 mb-4">
                                        <CustomerDetailItem
                                            label="Business name"
                                            value={business?.name ?? '-'}
                                        />
                                        <CustomerDetailItem
                                            label="Business Email"
                                            value={business?.email ?? '-'}
                                        />
                                        <CustomerDetailItem
                                            label="Credit Customer"
                                            value={business?.paymentTerms ? "Yes" : "No"}
                                        />
                                    </article>

                                    <article className="grid grid-cols-2 gap-5">
                                        <CustomerDetailItem
                                            label="Grouped Invoice"
                                            value={business?.groupedInvoice ? "Yes" : "No"}
                                        />
                                        <CustomerDetailItem
                                            label="Email Without Invoice"
                                            value={business?.paymentTerms && business?.groupedInvoice ? "Yes" : "No"}
                                        />
                                    </article>
                                </>
                            )}
                        </section>
                    </>
                )}
            </CardContent>
        </Card>
    );
}

interface ItemProps {
    label: string;
    value?: string | null;
}

function CustomerDetailItem({ label, value }: ItemProps) {
    return (
        <div className="min-w-0">
            <Label className="text-base text-[#737373] font-normal block mb-1">{label}</Label>
            <p className="text-sm whitespace-normal break-words min-w-0">
                {value ?? '-'}
            </p>
        </div>
    );
} 