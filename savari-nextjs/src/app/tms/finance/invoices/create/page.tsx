"use client";

import { format } from "date-fns";
import { Calculator, FileText } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { InvoiceForm } from "~/components/features/finance/invoices/form";
import { InvoiceCalculation, type Payment } from "~/components/features/finance/invoices/InvoiceCalculation";
import { PaymentForm, type PaymentFormData } from "~/components/features/finance/invoices/PaymentForm";
import InvoicePDF from "~/components/features/finance/invoices/pdf";
import { InvoiceTable } from "~/components/features/finance/invoices/table";
import { UnsavedChangesBar } from "~/components/features/finance/invoices/UnsavedChangesBar";
import { BackToBookingButton } from "~/components/features/shared/BackToBookingButton";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks/queries/use-auth";
import { useBusinesses } from "~/hooks/queries/use-businesses";
import { useCreateInvoice, useInvoice, useJobForInvoice } from "~/hooks/queries/use-invoices";
import { useOperatorSettings } from '~/hooks/queries/use-operator-settings';
import type { BusinessQueryParams } from "~/server/business";
import type { InvoiceCardData, InvoiceFormData, InvoiceTableItem, InvoiceTotal, InvoiceTotalType } from "~/types/entities/invoices";

// Payment interface

function CreateInvoiceContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    // Change this line to look for jobId instead of bookingId

    const jobId = searchParams.get('jobId');
    const regenerateFromId = searchParams.get('regenerateFrom');

    console.log('regenerateFromId', regenerateFromId)

    const { data: oldInvoiceData, isLoading: isInvoiceLoading } = useInvoice(regenerateFromId ? parseInt(regenerateFromId) : 0);
    const createInvoiceMutation = useCreateInvoice();
    const [notes, setNotes] = useState<string>("");
    const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const pdfRef = useRef<{ handleGeneratePDF: () => void }>(null);
    const [error, setError] = useState<string | null>(null);
    const [forceUpdate, setForceUpdate] = useState(0);
    const currencySign = useOperatorCurrencySign();
    const operatorTimeZone = useOperatorTimezone();

    // Add debug logging for operator context
    useEffect(() => {
        console.log('Debug - currencySign:', currencySign);
        console.log('Debug - operatorTimeZone:', operatorTimeZone);
    }, [currencySign, operatorTimeZone]);

    const [oldPayments, setOldPayments] = useState<Payment[]>([]);
    const [shouldShake, setShouldShake] = useState(false);

    // Add businesses query
    const [queryParams, setQueryParams] = useState<Partial<BusinessQueryParams>>({
        status: true,
        page: 1,
        limit: 100,
    });

    const stableQueryParams = useMemo(
        () => ({
            ...queryParams,
            status: true,
        }),
        [queryParams],
    );

    const businessesQuery = useBusinesses(stableQueryParams);

    // Form default values state
    const [formDefaultValues, setFormDefaultValues] = useState({
        customerName: "",
        businessName: "",
        invoiceDate: new Date(),
        dueDate: new Date(),
        depositRequired: false,
        depositDueDate: new Date(),
        poNumber: ""
    });

    // Fetch booking data if jobId exists
    const { data: bookingData, isLoading: isLoadingBooking, error: bookingError } = useJobForInvoice(
        jobId ? parseInt(jobId) : 0
    );

    // Add more detailed logging
    useEffect(() => {
        console.log('Debug - jobId:', jobId);
        console.log('Debug - isLoadingBooking:', isLoadingBooking);
        console.log('Debug - bookingError:', bookingError);
        console.log('Debug - bookingData:', bookingData);
        if (bookingData) {
            console.log('Debug - customer:', bookingData.customer);
            console.log('Debug - business:', bookingData.business);
            console.log('Debug - movements:', bookingData.movements);
        }
    }, [jobId, isLoadingBooking, bookingError, bookingData]);

    // Add this to your page component temporarily for debugging
    useEffect(() => {
        // You could also fetch valid booking IDs here to test with
    }, []);

    // Get operator settings
    const { data: operatorSettings } = useOperatorSettings();

    // Initialize with empty/default data
    const [invoiceFormData, setInvoiceFormData] = useState<InvoiceCardData>({
        customerName: "",
        businessName: "",
        invoiceDate: new Date().toISOString(),
        dueDate: new Date().toISOString(),
        depositRequired: false,
        depositDueDate: new Date().toISOString(),
        poNumber: "",
        contactName: "",
        phoneNumber: "",
        registrationNumber: "",
        vatNumber: "",
        address: "",
        logoSrc: operatorSettings?.logoUrl || "/SavariLogo.svg"
    });

    const [invoiceItems, setInvoiceItems] = useState<InvoiceTableItem[]>([]);
    const [invoiceTotals, setInvoiceTotals] = useState<InvoiceTotal[]>([
        { label: "Sub Total", amount: 0, type: "normal" },
        { label: "20% ( Total VAT on Expenses )", amount: 0, type: "vat" },
        { label: "5% ( Total VAT on Expenses )", amount: 0, type: "vat" },
        { label: "Total Amount", amount: 0, type: "total" },
        {
            label: "Total Amount Due",
            amount: 0,
            type: "final-total",
            // Remove the dueDate property completely
        }
    ]);

    const { calculateTotals } = InvoiceCalculation();

    // Monitor invoiceFormData changes
    useEffect(() => {
        console.log('InvoiceFormData changed:', invoiceFormData);
    }, [invoiceFormData]);

    // Monitor formDefaultValues changes
    useEffect(() => {
        console.log('FormDefaultValues changed:', formDefaultValues);
    }, [formDefaultValues]);

    // Handle error from booking data fetch
    useEffect(() => {
        if (bookingError) {
            const errorMessage = bookingError instanceof Error
                ? bookingError.message
                : "Failed to load booking data";

            if (errorMessage.includes("already has an active invoice")) {
                setError("This booking already has an active invoice. Please void the existing invoice before creating a new one.");
            } else if (errorMessage.includes("Only Booking type jobs with Provisional or Confirmed status can create invoices")) {
                setError("This booking must be accepted before creating an invoice. Please go back to the booking page and click 'Accept Booking' first.");
            } else {
                setError(errorMessage);
            }
        }
    }, [bookingError]);

    // Check if data is missing but no error was thrown
    // useEffect(() => {
    //     if (!isLoadingBooking && jobId && !bookingData && !bookingError) {
    //         setError("Unable to load booking data for invoice creation. This could mean the booking doesn't exist, has already been invoiced, or is not yet ready for invoicing.");
    //     }
    // }, [isLoadingBooking, jobId, bookingData, bookingError]);


    useEffect(() => {
        if (!regenerateFromId || !oldInvoiceData) return;

        // Process payments from old invoice
        if (oldInvoiceData.payments?.length > 0) {
            const formattedPayments = oldInvoiceData.payments.map((payment: any) => ({
                date: new Date(payment.paymentDate),
                amount: payment.amount / 100, // Convert from cents to dollars
                modeOfPayment: payment.paymentType,
                notes: payment.notes
            }));

            console.log('oldInvoiceData', oldInvoiceData)
            console.log('old Payments', oldInvoiceData.payments)

            setOldPayments(oldInvoiceData.payments ?? []);
            setPayments(formattedPayments)
            recalculateTotals(invoiceItems, formattedPayments);
            setHasUnsavedChanges(true);

            toast.success(`Loaded ${oldInvoiceData.payments.length} payments from previous invoice`);
        }

        // Optionally copy other fields from old invoice
        if (oldInvoiceData.notes) {
            setNotes(oldInvoiceData.notes);
        }

    }, [oldInvoiceData, regenerateFromId]);

    // Process booking data when available
    useEffect(() => {
        console.log('Process booking data useEffect - isLoadingBooking:', isLoadingBooking);
        console.log('Process booking data useEffect - bookingData:', bookingData);

        if (isLoadingBooking) {
            console.log('Still loading booking data, skipping processing');
            return;
        }

        if (!bookingData) {
            console.log('No booking data available');
            return;
        }

        console.log('Processing booking data...');

        // Process customer data
        if (bookingData.customer) {
            console.log('Customer data found:', bookingData.customer);
            // Properly combine firstName and lastName
            const firstName = bookingData.customer.firstName || "";
            const lastName = bookingData.customer.lastName || "";
            const customerName = `${firstName} ${lastName}`.trim() || "Unknown Customer";
            console.log('Computed customer name:', customerName);

            const currentDate = new Date();
            const jobDate = bookingData.jobDate ? new Date(bookingData.jobDate) : currentDate;

            // Calculate due date 7 days before job date
            const dueDate = new Date(jobDate);
            dueDate.setDate(dueDate.getDate() - 7);

            // For credit businesses, deposit should be disabled by default
            // For non-credit customers, use operator settings
            const isCreditBusiness = bookingData?.business?.paymentTerms === true;
            const depositRequiredSetting = isCreditBusiness ? false : (operatorSettings?.depositRequired || false);

            // Update form values
            const updatedFormValues = {
                customerName,
                businessName: bookingData.business?.name || "", // Fix: use business.name instead of businessName
                invoiceDate: currentDate,
                dueDate: dueDate, // Use the calculated dueDate instead of jobDate
                depositRequired: depositRequiredSetting,
                depositDueDate: currentDate,
                poNumber: ""
            };

            console.log('Setting form default values:', updatedFormValues);
            setFormDefaultValues(updatedFormValues);

            // Update card data (use same deposit logic as form values)
            const cardData = {
                customerName: customerName, // Use the properly combined name
                businessName: bookingData.business?.name || "", // Fix: use business.name
                invoiceDate: currentDate.toISOString(),
                dueDate: dueDate.toISOString(), // Use the calculated dueDate instead of jobDate
                depositRequired: depositRequiredSetting, // Use the same logic - disabled for credit businesses
                depositDueDate: currentDate.toISOString(),
                poNumber: "",
                contactName: operatorSettings?.companyName,
                phoneNumber: operatorSettings?.phone || "",
                registrationNumber: operatorSettings?.registrationNo?.toString() || "",
                vatNumber: operatorSettings?.vatNumber?.toString() || "",
                address: operatorSettings?.address || bookingData.customer.country,
                logoSrc: operatorSettings?.logoUrl || "/SavariLogo.svg",
                // Add customer data for the form
                firstName: bookingData.customer.firstName || "",
                lastName: bookingData.customer.lastName || "",
                email: bookingData.customer.email || "",
                phone: bookingData.customer.phone || ""
            };

            console.log('Setting invoice form data:', cardData);
            setInvoiceFormData(cardData);

            setForceUpdate(prev => prev + 1);
        }

        // Process movements and journeys
        if (bookingData.movements?.length > 0 && bookingData.journeys) {
            const newItems = bookingData.movements.map((movement: any, index: number) => {
                // Find the journey associated with this movement
                const journey = bookingData.journeys.find((j: any) => j.id === movement.journeyId) || bookingData.journeys[0];

                // Format collection address
                const collectionAddress = journey?.collectionAddress ?
                    `${journey.collectionAddress.name || journey.collectionAddress.firstLineAddress}` :
                    'Unknown location';

                // Format destination address
                const destinationAddress = journey?.destinationAddress ?
                    `${journey.destinationAddress.name || journey.destinationAddress.firstLineAddress}` :
                    'Unknown destination';

                // Format departure date as string instead of using DateDisplay component
                const departureDate = journey?.collectionAddress?.departureDate ?
                    format(new Date(journey.collectionAddress.departureDate), "EEEE, dd MMMM yyyy, HH:mm") : '';

                // Convert prices to decimal by dividing by 100
                const price = movement.price / 100;
                const totalPrice = movement.totalPrice / 100;

                return {
                    id: index.toString(),
                    jobId: bookingData.id,
                    description: `${collectionAddress} to ${destinationAddress}`,
                    dateTime: departureDate,
                    qty: 1,
                    price: price,
                    vatPercent: parseFloat(movement.vat) || 0,
                    total: totalPrice,
                    nominalCode: null
                };
            });

            setInvoiceItems(newItems);
            recalculateTotals(newItems, payments);
        } else {
            setInvoiceItems([]);
        }

        // Set notes if available
        if (bookingData.notes) {
            setNotes(bookingData.notes);
        }
    }, [bookingData, operatorSettings, isLoadingBooking]);

    // Calculate invoice totals
    const recalculateTotals = (
        items: InvoiceTableItem[],
        currentPayments: Payment[] = [],
        currentFormData?: Partial<InvoiceCardData>
    ) => {
        const formData = currentFormData || invoiceFormData;
        const updatedTotals = calculateTotals(items, currentPayments, formData);
        setInvoiceTotals(updatedTotals);
    };

    // Event handlers
    const handleFormChange = (data: Partial<InvoiceFormData>) => {
        setHasUnsavedChanges(true);

        setInvoiceFormData(prevData => {
            const newData = { ...prevData, ...data };

            if ('depositRequired' in data || 'depositDueDate' in data) {
                recalculateTotals(invoiceItems, payments, newData);
            }

            return newData;
        });
    };

    const handleItemsChange = (newItems: InvoiceTableItem[]) => {
        setHasUnsavedChanges(true);
        setInvoiceItems(newItems);
        recalculateTotals(newItems, payments);
    };

    const handleAddPayment = () => {
        setIsPaymentDialogOpen(true);
    };

    const handlePaymentSubmit = (data: PaymentFormData) => {
        const newPayment = {
            date: data.date,
            amount: data.amount * 100, // Convert pounds to pence for consistency with backend
            modeOfPayment: data.modeOfPayment,
            paymentType: "Payment",
            notes: data.notes || ""
        };


        setPayments(prevPayments => {
            const updatedPayments = [...prevPayments, newPayment];
            return updatedPayments;
        });

        recalculateTotals(invoiceItems, [...payments, newPayment]);
        setIsPaymentDialogOpen(false);
        setHasUnsavedChanges(true);
    };

    const handleDownloadPDF = async () => {
        // First save the invoice if there are unsaved changes
        if (hasUnsavedChanges) {
            const result = await saveInvoice();
            if (!result?.id) {
                toast.error('Please save the invoice first before downloading');
                return;
            }
            // Use the saved invoice ID
            const invoiceId = result.id;

            try {
                // Use the same API route as email to ensure consistent professional design
                const response = await fetch(`/api/generate-pdf?type=invoice&id=${invoiceId}`);

                if (!response.ok) {
                    throw new Error('Failed to generate PDF');
                }

                const blob = await response.blob();
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `invoice-${invoiceId}.pdf`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);

                toast.success('PDF downloaded successfully');
            } catch (error) {
                console.error('Failed to download PDF:', error);
                toast.error('Failed to download PDF');
            }
        } else {
            toast.error('Please save the invoice first before downloading');
        }
    };

    const handleSubmit = async (data: InvoiceFormData) => {
        await saveInvoice();
    };

    const handleSave = async () => {
        const result = await saveInvoice();

        // Add redirection to the invoice detail page if we have an invoice ID
        if (result?.id) {
            window.location.href = `/tms/finance/invoices/${result.id}`;
        }
    };

    // Add a reset function
    const handleReset = () => {
        // Show toast immediately
        toast.success("Changes reset successfully");

        // Set hasUnsavedChanges to false immediately
        setHasUnsavedChanges(false);

        // Reset form to initial values
        if (bookingData) {
            // Re-initialize form with booking data
            // This is similar to what's done in the useEffect for bookingData
            const customerName = bookingData.customer?.firstName || "";
            const currentDate = new Date();
            const jobDate = bookingData.jobDate ? new Date(bookingData.jobDate) : currentDate;

            // Calculate due date 7 days before job date
            const dueDate = new Date(jobDate);
            dueDate.setDate(dueDate.getDate() - 7);

            const depositRequiredSetting = operatorSettings?.depositRequired || false;

            // Reset form values
            setInvoiceFormData({
                customerName: bookingData.customer?.name || customerName,
                businessName: bookingData.businessName || "",
                invoiceDate: currentDate.toISOString(),
                dueDate: dueDate.toISOString(),
                depositRequired: depositRequiredSetting,
                depositDueDate: currentDate.toISOString(),
                poNumber: "",
                contactName: operatorSettings?.companyName,
                phoneNumber: operatorSettings?.phone || "",
                registrationNumber: operatorSettings?.registrationNo?.toString() || "",
                vatNumber: operatorSettings?.vatNumber?.toString() || "",
                address: operatorSettings?.address || bookingData.customer?.country,
                logoSrc: operatorSettings?.logoUrl || "/SavariLogo.svg"
            });

            // Reset notes
            setNotes(bookingData.notes || "");

            // Reset payments
            setPayments([]);

            // Reset invoice items (re-process movements and journeys)
            if (bookingData.movements?.length > 0 && bookingData.journeys) {
                // Re-create invoice items from movements
                const newItems = bookingData.movements.map((movement: any, index: number) => {
                    // Find the journey associated with this movement
                    const journey = bookingData.journeys.find((j: any) => j.id === movement.journeyId) || bookingData.journeys[0];

                    // Format collection address
                    const collectionAddress = journey?.collectionAddress ?
                        `${journey.collectionAddress.name || journey.collectionAddress.firstLineAddress}` :
                        'Unknown location';

                    // Format destination address
                    const destinationAddress = journey?.destinationAddress ?
                        `${journey.destinationAddress.name || journey.destinationAddress.firstLineAddress}` :
                        'Unknown destination';

                    // Format departure date as string
                    const departureDate = journey?.collectionAddress?.departureDate ?
                        format(new Date(journey.collectionAddress.departureDate), "EEEE, dd MMMM yyyy, HH:mm") : '';

                    // Convert prices to decimal by dividing by 100
                    const price = movement.price / 100;
                    const totalPrice = movement.totalPrice / 100;

                    return {
                        id: index.toString(),
                        jobId: bookingData.id,
                        description: `${collectionAddress} to ${destinationAddress}`,
                        dateTime: departureDate,
                        qty: 1,
                        price: price,
                        vatPercent: parseFloat(movement.vat) || 0,
                        total: totalPrice,
                        nominalCode: null
                    };
                });

                setInvoiceItems(newItems);
                recalculateTotals(newItems, []);
            }

            setForceUpdate(prev => prev + 1);
            // Make sure to set hasUnsavedChanges to false again at the end
            // to ensure it stays false after all state updates
            setTimeout(() => {
                setHasUnsavedChanges(false);
            }, 0);
        }
    };

    // Determine invoice status based on payments and business payment terms
    const determineInvoiceStatus = (payments: Payment[], hasPaymentTerms: boolean): string => {
        // Calculate total invoice amount
        const totalAmount = invoiceItems.reduce((sum, item) => {
            const itemSubtotal = item.price * item.qty;
            const vatAmount = itemSubtotal * (item.vatPercent / 100);
            return sum + itemSubtotal + vatAmount;
        }, 0);

        // Calculate total payments (convert from pence to pounds for comparison)
        const totalPaid = payments.reduce((sum, payment) => sum + (payment.amount / 100), 0);

        // For ALL customers (including credit businesses), determine status based on payments
        // Credit businesses should use normal invoice statuses, NOT "Credit" status
        if (totalPaid >= totalAmount) {
            // Use small tolerance for floating point comparison
            return Math.abs(totalPaid - totalAmount) <= 1 ? "Paid" : "Overpaid";
        }

        if (totalPaid > 0) {
            return "Part Paid";
        }

        return "Unpaid";
    };

    // Consolidated save invoice function
    const saveInvoice = async () => {
        try {
            setIsSaving(true);
            const jobIdNum = jobId ? parseInt(jobId) : 0;

            if (!jobIdNum) {
                throw new Error("Missing booking ID");
            }

            const formattedPayments = payments.map(payment => ({
                amount: payment.amount, // Already in pence from local state
                paymentDate: payment.date instanceof Date ? payment.date : new Date(payment.date),
                paymentType: payment.modeOfPayment,
                notes: ""
            }));


            // Make sure we're correctly checking the businessPaymentTerms value
            const hasPaymentTerms = bookingData?.businessPaymentTerms === true;

            // Determine the correct status based on business payment terms
            const invoiceStatus = determineInvoiceStatus(payments, hasPaymentTerms);

            const invoiceData = {
                customerId: bookingData?.customer?.id,
                invoiceDate: new Date(invoiceFormData.invoiceDate),
                dueDate: new Date(invoiceFormData.dueDate),
                purchaseOrderNumber: invoiceFormData.poNumber,
                requiredDeposit: invoiceFormData.depositRequired,
                depositDueDate: invoiceFormData.depositRequired && invoiceFormData.depositDueDate ? new Date(invoiceFormData.depositDueDate) : undefined,
                notes: notes,
                status: invoiceStatus, // Set the status based on our determination
                type: "Single",
                items: invoiceItems.map(item => ({
                    jobId: jobIdNum,
                    description: item.description,
                    quantity: item.qty,
                    unitCost: item.price * 100, // Convert back to cents for storage
                    vat: item.vatPercent,
                    vatType: "standard",
                    nominalCodeId: item.nominalCode
                })),
                payments: formattedPayments
            };

            let invoiceResult;
            try {
                invoiceResult = await createInvoiceMutation.mutateAsync(invoiceData as any);
            } catch (error) {
                throw error;
            }

            if (invoiceResult?.id) {
                // Update toast to success
                toast.success("Invoice saved successfully");
                setHasUnsavedChanges(false); // Fixed: should be false when saved
                return invoiceResult; // Return the result
            } else {
                toast.error("Failed to create invoice");
                return null;
            }
        } catch (error: any) {
            toast.error(`Failed to save invoice: ${error.message || "Unknown error"}`);
            return null;
        } finally {
            setIsSaving(false);
        }
    };


    // Handle save and send action
    const handleSaveAndSend = async () => {
        try {
            // Save the invoice first
            const result = await saveInvoice();

            if (!result?.id) {
                toast.error('Failed to save invoice');
                return;
            }

            // Redirect to email page
            window.location.href = `/tms/email?type=invoice&id=${result.id}`;
        } catch (error) {
            toast.error('Failed to save invoice');
        }
    };

    // Add a comprehensive loading state
    const isLoading = isLoadingBooking || (regenerateFromId && isInvoiceLoading);
    const hasData = bookingData || (regenerateFromId && oldInvoiceData);

    return (
        <section>
            {/* Error message */}
            {error && (
                <div className="border border-red-300 bg-red-50 text-red-800 rounded-md p-4 mb-6">
                    <p className="flex items-center mb-3">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        {error}
                    </p>
                    {error.includes("must be accepted before creating an invoice") && jobId && (
                        <button
                            onClick={() => router.push(`/tms/jobs/bookings/${jobId}`)}
                            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors duration-200 flex items-center gap-2 text-sm"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                            Go to Booking & Accept
                        </button>
                    )}
                </div>
            )}

            {/* Loading state */}
            {isLoading && (
                <div className="border rounded-md p-6 mb-6 bg-slate-100">
                    <p className="text-center">Loading booking data...</p>
                </div>
            )}

            {/* Invoice form */}
            {!error && !isLoading && hasData && (
                <>
                    {/* Invoice header */}
                    <div className="border rounded-md p-6 mb-6 bg-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                        <BackToBookingButton
                            jobId={jobId ? parseInt(jobId, 10) : null}
                            variant="button"
                            className="self-start"
                        />
                        <p className="text-2xl font-bold uppercase text-center">Create New Invoice</p>
                        <div className="w-[120px]"></div> {/* Spacer for centering */}
                    </div>

                    {/* Main content - Full width form */}
                    <div className="w-full">
                        <InvoiceForm
                            key={forceUpdate}
                            defaultValues={formDefaultValues}
                            onSubmit={handleSubmit}
                            onChange={handleFormChange}
                            businessData={bookingData?.business}
                            journeys={bookingData?.journeys}
                            businesses={businessesQuery.data?.businesses || []}
                            customerData={bookingData?.customer ? {
                                id: bookingData.customer.id,
                                firstName: bookingData.customer.firstName || "",
                                lastName: bookingData.customer.lastName || "",
                                email: bookingData.customer.email || "",
                                phone: bookingData.customer.phone || "",
                                businessId: bookingData.customer.businessId || "",
                                addressLine1: bookingData.customer.addressLine1 || "",
                                addressLine2: bookingData.customer.addressLine2 || "",
                                city: bookingData.customer.city || "",
                                postcode: bookingData.customer.postcode || "",
                                country: bookingData.customer.country || "",
                                notes: bookingData.customer.notes || "",
                                status: bookingData.customer.status ?? true,
                            } : undefined}
                        />
                    </div>

                    {/* Invoice Items Table */}
                    <div className="mt-6">
                        <InvoiceTable
                            key={`table-${forceUpdate}`}
                            items={invoiceItems}
                            onItemsChange={handleItemsChange}
                        />
                    </div>

                    {/* Invoice Notes */}
                    <Card className="mt-8 shadow-sm">
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-lg">
                                <FileText className="h-5 w-5 text-orange-600" />
                                Additional Notes
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <textarea
                                className="w-full min-h-[120px] p-4 border border-gray-200 bg-white rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                                placeholder="Add any additional notes or instructions for this invoice..."
                                value={notes}
                                onChange={(e) => {
                                    setNotes(e.target.value);
                                    setHasUnsavedChanges(true);
                                }}
                            />
                            <p className="text-sm text-gray-500 mt-2">
                                These notes will appear on the invoice PDF and can be seen by your customer.
                            </p>
                        </CardContent>
                    </Card>

                    {/* Invoice Total */}
                    <div className="mt-8 mb-12 flex justify-end">
                        <Card className="w-[600px] shadow-lg border-0 bg-gradient-to-br from-slate-50 to-white">
                            <CardHeader className="pb-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-lg">
                                <CardTitle className="flex items-center gap-2 text-xl font-bold text-gray-800">
                                    <Calculator className="h-6 w-6 text-blue-600" />
                                    Invoice Summary
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6">
                                <div className="space-y-4">
                                    {invoiceTotals.map((item, index) => (
                                        // Only render the item if it's not a deposit-due with amount 0
                                        (item.type !== 'deposit-due' || item.amount > 0) && (
                                            <div key={index}>
                                                <div className={`
                                                    flex justify-between items-center p-4 rounded-lg transition-all duration-200 hover:shadow-md
                                                    ${item.type === 'final-total'
                                                        ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-green-500'
                                                        : item.type === 'total'
                                                            ? 'bg-gradient-to-r from-blue-50 to-indigo-50 border-l-4 border-blue-500'
                                                            : item.type === 'vat'
                                                                ? 'bg-gradient-to-r from-gray-50 to-slate-50 border-l-4 border-gray-400'
                                                                : item.type === 'payment'
                                                                    ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-l-4 border-green-400'
                                                                    : item.type === 'refund'
                                                                        ? 'bg-gradient-to-r from-red-50 to-red-100 border-l-4 border-red-400'
                                                                        : item.type === 'deposit-due'
                                                                            ? 'bg-gradient-to-r from-red-100 to-red-50 border-l-4 border-red-600 animate-pulse'
                                                                            : item.type === 'outstanding'
                                                                                ? 'bg-gradient-to-r from-orange-100 to-amber-50 border-l-4 border-orange-500'
                                                                                : item.type === 'overpaid'
                                                                                    ? 'bg-gradient-to-r from-blue-100 to-blue-50 border-l-4 border-blue-600'
                                                                                    : 'bg-gray-50 border-l-4 border-gray-300'
                                                    }
                                                `}>
                                                    <div className={`
                                                        ${item.type === 'final-total'
                                                            ? 'text-xl font-bold text-green-800'
                                                            : item.type === 'total'
                                                                ? 'text-lg font-semibold text-blue-800'
                                                                : item.type === 'vat'
                                                                    ? 'text-base font-medium text-gray-700'
                                                                    : item.type === 'payment'
                                                                        ? 'text-base font-medium text-green-700'
                                                                        : item.type === 'refund'
                                                                            ? 'text-base font-medium text-red-700'
                                                                            : item.type === 'deposit-due'
                                                                                ? 'text-lg font-bold text-red-800'
                                                                                : item.type === 'outstanding'
                                                                                    ? 'text-xl font-bold text-orange-800'
                                                                                    : item.type === 'overpaid'
                                                                                        ? 'text-xl font-bold text-blue-800'
                                                                                        : 'text-base text-gray-700'
                                                        }
                                                    `}>
                                                        {item.type === ('payment' as InvoiceTotalType) ? (
                                                            <div className="flex flex-col gap-1">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-green-600">✓ Less:</span>
                                                                    <span className="font-semibold">{item.modeOfPayment} Payment</span>
                                                                </div>
                                                                {item.paymentDate && (
                                                                    <div className="text-sm text-gray-600">
                                                                        Paid on {item.paymentDate}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : item.type === ('refund' as InvoiceTotalType) ? (
                                                            <div className="flex flex-col gap-1">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-red-600">↩ Add:</span>
                                                                    <span className="font-semibold">{item.modeOfPayment} Refund</span>
                                                                </div>
                                                                {item.reason && (
                                                                    <div className="text-sm text-red-600 font-medium">
                                                                        Reason: {item.reason}
                                                                    </div>
                                                                )}
                                                                {item.paymentDate && (
                                                                    <div className="text-sm text-gray-600">
                                                                        Refunded on {item.paymentDate}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            item.label
                                                        )}
                                                    </div>
                                                    <div className={`
                                                        ${item.type === 'final-total'
                                                            ? 'text-xl font-bold text-green-800'
                                                            : item.type === 'total'
                                                                ? 'text-lg font-semibold text-blue-800'
                                                                : item.type === 'vat'
                                                                    ? 'text-base font-medium text-gray-700'
                                                                    : item.type === 'payment'
                                                                        ? 'text-base font-medium text-green-700'
                                                                        : item.type === 'refund'
                                                                            ? 'text-base font-medium text-red-700'
                                                                            : item.type === 'deposit-due'
                                                                                ? 'text-lg font-bold text-red-800'
                                                                                : item.type === 'outstanding'
                                                                                    ? 'text-xl font-bold text-orange-800'
                                                                                    : item.type === 'overpaid'
                                                                                        ? 'text-xl font-bold text-blue-800'
                                                                                        : 'text-base text-gray-700'
                                                        }
                                                    `}>
                                                        {(item.type === 'payment' || item.type === 'refund') && item.type === 'payment' ? '-' : ''}
                                                        {item.amount.toFixed(2)} {currencySign}
                                                    </div>
                                                </div>
                                            </div>
                                        )
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Payment Dialog */}
                    <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Add Payment</DialogTitle>
                                <DialogDescription>
                                    Add payment method below
                                </DialogDescription>
                            </DialogHeader>
                            <PaymentForm
                                onSubmit={handlePaymentSubmit}
                                onCancel={() => setIsPaymentDialogOpen(false)}
                                currencySign={currencySign}
                            />
                        </DialogContent>
                    </Dialog>

                    {/* Hidden PDF component */}
                    <div style={{ position: "absolute", left: "-9999px", top: 0, width: "1000px", height: "1000px", overflow: "hidden" }}>
                        <InvoicePDF
                            ref={pdfRef}
                            invoiceData={invoiceFormData}
                            logoSrc={operatorSettings?.logoUrl || "/SavariLogo.svg"}
                            invoiceItems={invoiceItems}
                            invoiceTotals={invoiceTotals}
                            invoiceId="DRAFT"
                            notes={notes}
                            canDownload={true}
                            canView={true}
                        />
                    </div>

                    {/* UnsavedChangesBar */}
                    {hasUnsavedChanges && (
                        <UnsavedChangesBar
                            hasChanges={hasUnsavedChanges}
                            loading={isSaving}
                            onSave={handleSave}
                            onReset={handleReset}
                            onSaveAndSend={handleSaveAndSend}
                        />
                    )}
                </>
            )}
        </section>
    );
}

// Loading fallback component
function CreateInvoiceLoading() {
    return (
        <section>
            <div className="border rounded-md p-6 mb-6 bg-slate-100">
                <p className="text-center">Loading...</p>
            </div>
        </section>
    );
}

// Main page component wrapped with Suspense
function CreateInvoicePage() {
    return (
        <Suspense fallback={<CreateInvoiceLoading />}>
            <CreateInvoiceContent />
        </Suspense>
    );
}

export default CreateInvoicePage; 