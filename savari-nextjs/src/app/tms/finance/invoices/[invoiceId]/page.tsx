"use client";

import { Calculator, FileText, MinusIcon, PlusIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { InvoiceForm } from "~/components/features/finance/invoices/form";
import { PaymentForm, type PaymentFormData } from "~/components/features/finance/invoices/PaymentForm";
import InvoicePDF from "~/components/features/finance/invoices/pdf";
import { InvoiceTable } from "~/components/features/finance/invoices/table";
import { UnsavedChangesBar } from "~/components/features/finance/invoices/UnsavedChangesBar";
import { VoidInvoiceDialog } from "~/components/features/finance/invoices/VoidInvoiceDialog";
import { BackToBookingButton } from "~/components/features/shared/BackToBookingButton";
import { Button } from "~/components/ui/button";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "~/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "~/components/ui/dialog";
import { useOperatorCurrencySign, useOperatorTimezone } from "~/hooks/queries/use-auth";

import { useInvoice, useUpdateInvoice, useVoidInvoice } from "~/hooks/queries/use-invoices";
import { useOperatorSettings } from "~/hooks/queries/use-operator-settings";
import type {
    InvoiceCardData,
    InvoiceFormData,
    InvoiceTableItem,
    InvoiceTotal,
    InvoiceTotalType
} from "~/types/entities/invoices";
import { INVOICE_STATUS } from "~/types/entities/invoices";

import { format } from "date-fns";
import { InvoiceCalculation, type Payment } from "~/components/features/finance/invoices/InvoiceCalculation";
import InvoiceEditSkeleton from "~/components/features/finance/invoices/InvoiceEditSkeleton";
import { RefundForm } from "~/components/features/finance/invoices/PaymentForm";
import { useBusinesses } from "~/hooks/queries/use-businesses";
import { useCustomer } from "~/hooks/queries/use-customers";
import { fromCents } from "~/lib/utils/financial";
import type { SettingsData } from "~/lib/validations";
import type { BusinessQueryParams } from "~/server/business";


function InvoicePage() {
    const params = useParams();
    const invoiceId = parseInt(params.invoiceId as string, 10);
    const [notes, setNotes] = useState<string>("");
    const router = useRouter();
    const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
    const [isRefundDialogOpen, setIsRefundDialogOpen] = useState(false);
    const [isVoidDialogOpen, setIsVoidDialogOpen] = useState(false);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [resetCounter, setResetCounter] = useState(1);
    const [isInitialLoad, setIsInitialLoad] = useState(true);

    // Add a new state to track if data is being loaded from server
    const [isDataLoading, setIsDataLoading] = useState(true);

    // Add a state to track user-initiated changes
    const [hasUserChanges, setHasUserChanges] = useState(false);

    // NEW: Add states for sent invoice validation
    const [hasSentInvoiceChanges, setHasSentInvoiceChanges] = useState(false);
    const [sentInvoiceWarningShown, setSentInvoiceWarningShown] = useState(false);
    const [originalInvoiceData, setOriginalInvoiceData] = useState<any>(null);

    const currencySign = useOperatorCurrencySign();
    const operatorTimeZone = useOperatorTimezone();

    const [queryParams, setQueryParams] = useState<Partial<BusinessQueryParams>>({
        status: true,
        page: 1,
        limit: 10,
    });

    // Fetch invoice data using the hook
    const { data: invoiceData, isLoading, error, refetch: refetchInvoiceData } = useInvoice(invoiceId)


    const stableQueryParams = useMemo(
        () => ({
            ...queryParams,
            status: true,
        }),
        [queryParams],
    );

    const businessesQuery = useBusinesses(stableQueryParams);
    const businesses = businessesQuery.data?.data || [];

    useEffect(() => {
        if (invoiceData) {
            // Store original invoice data for comparison
            if (!originalInvoiceData) {
                setOriginalInvoiceData({
                    totalAmount: invoiceData.totalAmount,
                    items: invoiceData.items,
                    sentAt: invoiceData.sentAt
                });
            }
        }
    }, [invoiceData, invoiceId]);

    // NEW: Monitor changes to sent invoices
    useEffect(() => {
        if (invoiceData && originalInvoiceData && hasUserChanges) {
            const invoiceWasSent = !!invoiceData.sentAt;

            if (invoiceWasSent) {
                // Check if there are meaningful changes to invoice data
                const currentTotal = calculateInvoiceTotal();
                const originalTotal = originalInvoiceData.totalAmount / 100; // Convert from pence
                const totalChanged = Math.abs(currentTotal - originalTotal) > 0.01;

                if (totalChanged && !hasSentInvoiceChanges) {
                    setHasSentInvoiceChanges(true);

                    // Show warning toast if not already shown
                    if (!sentInvoiceWarningShown) {
                        toast.warning("Invoice Data Changed After Sending", {
                            description: "This invoice was already sent to the customer. Changes may require generating a new invoice.",
                            duration: 8000,
                        });
                        setSentInvoiceWarningShown(true);
                    }
                }
            }
        }
    }, [invoiceData, originalInvoiceData, hasUserChanges, hasSentInvoiceChanges, sentInvoiceWarningShown]);


    const customer = invoiceData?.customer ?? null;
    const { data: customerData, isLoading: isLoadingCustomer, refetch: refetchCustomerData } = useCustomer(customer?.id);

    const [localCustomer, setLocalCustomer] = useState(customer);

    useEffect(() => {
        if (customerData) {
            setLocalCustomer(customerData);
        }
    }, [customerData]);

    // Helper function to calculate current invoice total
    const calculateInvoiceTotal = () => {
        if (!invoiceItems || invoiceItems.length === 0) return 0;

        return invoiceItems.reduce((sum, item) => {
            const itemSubtotal = (item.price || 0) * (item.qty || 0);
            const vatAmount = itemSubtotal * ((item.vatPercent || 0) / 100);
            return sum + itemSubtotal + vatAmount;
        }, 0);
    };

    const { data: operatorSettings } = useOperatorSettings();
    const { mutateAsync: updateInvoice } = useUpdateInvoice();
    const { mutateAsync: voidInvoice } = useVoidInvoice();

    // Handle void button click - opens confirmation dialog
    const handleVoid = () => {
        setIsVoidDialogOpen(true);
    };

    // Handle confirmed void action
    const confirmVoid = async () => {
        if (!invoiceData) return;

        try {
            setIsSaving(true);

            // Get payment information for success message
            const hasPayments = invoiceData.payments && invoiceData.payments.length > 0;
            const totalPaidAmount = hasPayments ? invoiceData.payments.reduce((sum: number, payment: any) => sum + (payment.amount || 0), 0) : 0;

            // Call the void invoice mutation
            await voidInvoice(invoiceId);

            // Close dialog
            setIsVoidDialogOpen(false);

            if (hasPayments && totalPaidAmount > 0) {
                toast.success(
                    `Invoice voided successfully. ⚠️ REMINDER: £${totalPaidAmount / 100} in payments need to be manually refunded to customers.`,
                    {
                        duration: 8000, // Show for 8 seconds
                    }
                );
            } else {
                toast.success("Invoice voided successfully");
            }

        } catch (error: any) {
            toast.error(`Failed to void invoice: ${error.message || "Unknown error"}`);
        } finally {
            setIsSaving(false);
        }
    };

    // Create refs for PDF components
    const hiddenPdfRef = useRef<{ handleGeneratePDF: () => void }>(null);

    // State for invoice data
    const [invoiceFormData, setInvoiceFormData] = useState<InvoiceCardData>({
        customerName: "",
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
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
        logoSrc: ""
    });
    const [invoiceItems, setInvoiceItems] = useState<InvoiceTableItem[]>([]);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [refunds, setRefunds] = useState<any[]>([]); // Changed to any[] as RefundFormData is removed
    const [invoiceTotals, setInvoiceTotals] = useState<InvoiceTotal[]>([]);

    const { calculateTotals } = InvoiceCalculation();

    // Helper function to format address from object
    const formatAddress = (obj: any, fields: string[]) => {
        return fields.map(field => obj[field]).filter(Boolean).join(", ");
    };

    // Log errors and update UI
    useEffect(() => {
        // Get timestamp from URL if present
        const timestamp = new URLSearchParams(window.location.search).get('t');

        if (error) {
            toast.error(`Error loading invoice: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }, [error]);

    // Update form data when operator settings or invoice data changes
    useEffect(() => {
        // Only update if we're not currently saving to prevent flash during save operations
        if (isSaving) return;

        // Set data loading flag to true when starting to load
        setIsDataLoading(true);

        // Set initial data from operator settings
        if (operatorSettings) {
            setInvoiceFormData(prev => ({
                ...prev,
                businessName: operatorSettings.companyName || prev.businessName,
                phoneNumber: operatorSettings.phone || prev.phoneNumber,
                registrationNumber: operatorSettings.registrationNo || prev.registrationNumber,
                vatNumber: operatorSettings.vatNumber || prev.vatNumber,
                address: formatAddress(operatorSettings, ['address', 'city', 'country']),
                logoSrc: operatorSettings.logoUrl || "/SavariLogo.svg",
                depositRequired: operatorSettings.depositRequired || prev.depositRequired
            }));
        }

        // Update with invoice data when available (only if not saving)
        if (invoiceData && !isSaving) {
            const formattedInvoiceData = {
                customerId: invoiceData.customerId,
                customerName: invoiceData.customer?.name || "",
                firstName: invoiceData.customer?.firstName || "",
                lastName: invoiceData.customer?.lastName || "",
                email: invoiceData.customer?.email || "",
                phone: invoiceData.customer?.phone || "",
                businessName: invoiceData.business?.name || "",
                invoiceDate: invoiceData.invoiceDate ? new Date(invoiceData.invoiceDate).toISOString() : new Date().toISOString(),
                dueDate: invoiceData.dueDate ? new Date(invoiceData.dueDate).toISOString() : new Date().toISOString(),
                depositRequired: invoiceData.requiredDeposit !== undefined ? invoiceData.requiredDeposit : operatorSettings?.depositRequired || false,
                depositDueDate: invoiceData.depositDueDate ? new Date(invoiceData.depositDueDate).toISOString() : new Date().toISOString(),
                poNumber: invoiceData.purchaseOrderNumber || "",
                contactName: operatorSettings?.companyName || "",
                phoneNumber: operatorSettings?.phone || "",
                registrationNumber: operatorSettings?.registrationNo || invoiceData.customer.registrationNumber || "",
                vatNumber: operatorSettings?.vatNumber || invoiceData.customer.vatNumber || "",
                address: invoiceData.customer.addressLine1
                    ? formatAddress(invoiceData.customer, ['addressLine1', 'city', 'country'])
                    : operatorSettings ? formatAddress(operatorSettings, ['address', 'city', 'country']) : "",
                logoSrc: operatorSettings?.logoUrl || "/SavariLogo.svg"
            };

            setInvoiceFormData(formattedInvoiceData);
            setNotes(invoiceData.notes || "");

            // Payment and refund arrays will be processed later with consistent logic


            // Convert invoice items to table format
            if (invoiceData.items && invoiceData.items.length > 0) {
                const tableItems = invoiceData.items.map((item: any, index: number) => {
                    // Debug logs to check journey data

                    // Find the matching journey for this job
                    const matchingJourney = invoiceData.journeys?.find(
                        (journey: any) => journey.jobId === item.jobId
                    );


                    // Format the date as string instead of using DateDisplay component
                    const formattedDate = matchingJourney?.collectionAddress?.departureDate ?
                        format(new Date(matchingJourney.collectionAddress.departureDate), "EEEE, dd MMMM yyyy, HH:mm") : '';

                    // Simply use the item description directly
                    const description = item.description;

                    // Log the final description

                    // Log the nominal code

                    // Create the formatted nominal code display string if available
                    const nominalCodeDisplay = item.nominalCode ?
                        `${item.nominalCode.nominalNumber} - ${item.nominalCode.title}` :
                        item.nominalCodeId || "";

                    return {
                        id: index.toString(),
                        jobId: item.jobId?.toString() || "",
                        description: description,
                        dateTime: formattedDate,
                        qty: item.quantity || 0,
                        price: (item.unitCost || 0) / 100,
                        vatPercent: parseFloat(item.vat || "0"),
                        total: item.totalAmount || 0,
                        nominalCode: item.nominalCodeId || "",
                        nominalCodeDisplay: nominalCodeDisplay
                    };
                });

                setInvoiceItems(tableItems);

                // Process payments and refunds based on status
                const allPaymentRecords = invoiceData.payments || [];

                const existingPayments = allPaymentRecords
                    .filter((payment: any) => payment.status === "succeeded") // Only succeeded payments
                    .map((payment: any) => ({
                        date: new Date(payment.paymentDate),
                        amount: fromCents(payment.amount), // Convert from cents to display currency
                        modeOfPayment: payment.paymentType,
                        notes: payment.notes ?? ''
                    }));

                const existingRefunds = allPaymentRecords
                    .filter((payment: any) => payment.status === "refund") // Status 'refund' indicates refunds
                    .map((refund: any) => {
                        // Extract reason from notes, handling duplicated format
                        const notes = refund.notes || '';

                        // Handle format: "REFUND: reason | Original payment: method | REFUND: reason | Original payment: method"
                        // OR simple format: "REFUND: reason | Original payment: method"
                        let reason = 'Refund';
                        let additionalNotes = '';

                        if (notes.startsWith('REFUND: ')) {
                            // Find the first occurrence of the pattern
                            const firstRefundMatch = notes.match(/^REFUND: ([^|]+)/);
                            if (firstRefundMatch) {
                                reason = firstRefundMatch[1].trim();
                            }

                            // Extract any additional notes after the refund info
                            const parts = notes.split(' | ');
                            // Skip REFUND and Original payment parts, get remaining
                            const noteParts = parts.filter((part: string) =>
                                !part.startsWith('REFUND:') &&
                                !part.startsWith('Original payment:')
                            );
                            additionalNotes = noteParts.join(' | ');
                        } else {
                            additionalNotes = notes;
                        }

                        return {
                            date: new Date(refund.paymentDate),
                            amount: fromCents(Math.abs(refund.amount)), // Convert from cents and ensure positive amount for display
                            modeOfPayment: refund.paymentType,
                            reason: reason,
                            notes: additionalNotes
                        };
                    });

                setPayments(existingPayments);
                setRefunds(existingRefunds);
                recalculateTotals(tableItems, existingPayments, formattedInvoiceData, existingRefunds);
            } else {
                setInvoiceItems([]);
                setPayments([]);
                setRefunds([]);
                // Still recalculate totals even with empty items to show deposit if required
                recalculateTotals([], [], formattedInvoiceData, []);
            }
        }

        // After all data is loaded, set loading to false
        setIsDataLoading(false);

        if (invoiceData && resetCounter === 1) {
            setResetCounter(1);
            // Set isInitialLoad to false after initial data is loaded
            setIsInitialLoad(false);
        }
    }, [invoiceData, operatorSettings]);

    // Update form data when submitted
    const handleSubmit = (data: InvoiceFormData) => {
        setHasUnsavedChanges(true);
        setInvoiceFormData(prevData => ({
            ...prevData,
            ...data,
            invoiceDate: data.invoiceDate instanceof Date ? data.invoiceDate.toISOString() : prevData.invoiceDate,
            dueDate: data.dueDate instanceof Date ? data.dueDate.toISOString() : prevData.dueDate,
            depositDueDate: data.depositDueDate instanceof Date ? data.depositDueDate.toISOString() : prevData.depositDueDate
        }));
    };

    // Handle real-time form changes
    const handleFormChange = (data: Partial<InvoiceFormData>) => {
        // Only set hasUnsavedChanges if not during data loading
        if (!isDataLoading) {
            setHasUnsavedChanges(true);
            setHasUserChanges(true);

            // NEW: Reset sent invoice warning state when user makes form changes
            if (hasSentInvoiceChanges) {
                setSentInvoiceWarningShown(false);
            }
        }
        setInvoiceFormData(prevData => {
            const newData = { ...prevData, ...data };

            // If deposit settings changed, recalculate totals immediately
            if ('depositRequired' in data || 'depositDueDate' in data) {
                recalculateTotals(invoiceItems, payments, newData, refunds);
            }

            return newData;
        });
    };

    // Handle changes to invoice items
    const handleItemsChange = (newItems: InvoiceTableItem[], isUserChange: boolean = false) => {
        setInvoiceItems(newItems);

        // Set hasUnsavedChanges to true only if it's a user-initiated change
        if (isUserChange) {
            setHasUnsavedChanges(true);
            setHasUserChanges(true);

            // NEW: Reset sent invoice warning state when user makes new changes
            // This allows the warning to trigger again if they continue modifying
            if (hasSentInvoiceChanges) {
                setSentInvoiceWarningShown(false);
            }
        }

        recalculateTotals(newItems, payments, invoiceFormData, refunds);
    };

    // Handle add payment button click
    const handleAddPayment = () => {
        setIsPaymentDialogOpen(true);
        // Don't set hasUnsavedChanges here, only set it when a payment is actually submitted
    };

    // Update the payment submit handler
    const handlePaymentSubmit = (data: PaymentFormData) => {
        setHasUnsavedChanges(true);
        setHasUserChanges(true);

        // NEW: Reset sent invoice warning state when adding payments
        if (hasSentInvoiceChanges) {
            setSentInvoiceWarningShown(false);
        }

        const newPayment = {
            date: data.date,
            amount: data.amount * 100, // Convert pounds to pence for consistency with backend
            modeOfPayment: data.modeOfPayment,
            paymentType: "Payment",
            notes: data.notes || ""
        };

        setPayments(prevPayments => [...prevPayments, newPayment]);
        recalculateTotals(invoiceItems, [...payments, newPayment]);
        setIsPaymentDialogOpen(false);

        toast.success("Payment recorded successfully", {
            description: "Remember to click Save to persist the changes."
        });
    };

    // Add the refund submit handler
    // const handleRefundSubmit = (data: any) => {
    //     setHasUnsavedChanges(true);

    //     const newRefund = {
    //         date: data.date,
    //         amount: data.amount * 100, // Convert pounds to pence for consistency with backend
    //         modeOfPayment: data.modeOfPayment,
    //         paymentType: "Refund",
    //         reason: data.reason,
    //         notes: data.notes || ""
    //     };

    //     setRefunds(prevRefunds => [...prevRefunds, newRefund]);
    //     // Refunds increase the amount due (opposite of payments)
    //     recalculateTotals(invoiceItems, payments, undefined, refunds.concat(newRefund));
    //     setIsRefundDialogOpen(false);

    //     toast.success("Refund recorded successfully", {
    //         description: "Remember to click Save to persist the changes and process the actual refund manually through your payment system."
    //     });
    // };


    const handleRefundSubmit = (data: any) => {
        setHasUnsavedChanges(true);
        setHasUserChanges(true);

        // Reset sent invoice warning state when adding refunds
        if (hasSentInvoiceChanges) {
            setSentInvoiceWarningShown(false);
        }

        const newRefund = {
            date: data.date,
            amount: data.amount * 100, // Convert pounds to pence for consistency with backend
            modeOfPayment: data.modeOfPayment,
            paymentType: "Refund",
            reason: data.reason,
            notes: data.notes || ""
        };

        setRefunds(prevRefunds => [...prevRefunds, newRefund]);
        recalculateTotals(invoiceItems, payments, invoiceFormData, [...refunds, newRefund]);
        setIsRefundDialogOpen(false);

        toast.success("Refund recorded successfully", {
            description: "Remember to click Save to persist the changes."
        });
    };

    // Update the recalculateTotals function to pass both backend values
    const recalculateTotals = (
        items: InvoiceTableItem[],
        currentPayments: Payment[] = [],
        currentFormData?: Partial<InvoiceCardData>,
        currentRefunds: any[] = [] // Added currentRefunds parameter
    ) => {
        const formData = currentFormData || invoiceFormData;
        const updatedTotals = calculateTotals(
            items,
            currentPayments,
            formData,
            invoiceData?.dueAmount, // Pass the backend dueAmount
            invoiceData?.totalAmount, // Pass the backend totalAmount
            currentRefunds // Pass currentRefunds to calculateTotals
        );
        setInvoiceTotals(updatedTotals);
    };

    // Handle save action
    const handleSave = async (newPaymentData?: PaymentFormData, newRefundData?: any) => {
        try {
            setIsSaving(true);

            // Get the deposit amount and total payments
            const depositTotal = invoiceTotals.find(item => item.type === "deposit")?.amount || 0;

            // Calculate total payments (convert from pence back to pounds for calculation)
            let totalPayments = payments.reduce((sum, payment) => sum + (payment.amount / 100), 0);
            let totalRefunds = refunds.reduce((sum, refund) => sum + (refund.amount / 100), 0);

            // Create new payment object if provided
            let newPayment;
            if (newPaymentData) {
                newPayment = {
                    amount: Math.round(newPaymentData.amount * 100), // Convert to pence
                    paymentDate: newPaymentData.date,
                    paymentType: newPaymentData.modeOfPayment,
                    notes: newPaymentData.notes || ""
                };
                totalPayments += newPaymentData.amount;
            }

            // Create new refund object if provided
            let newRefund;
            if (newRefundData) {
                newRefund = {
                    amount: Math.round(newRefundData.amount * 100), // Convert to pence
                    paymentDate: newRefundData.date,
                    paymentType: newRefundData.modeOfPayment,
                    status: "refund",
                    reason: newRefundData.reason,
                    notes: newRefundData.notes || ""
                };
                totalRefunds += newRefundData.amount;
            }

            // Find the remaining deposit amount
            const remainingDepositAmount = invoiceTotals.find(item => item.type === "deposit-due")?.amount || 0;

            // Adjust remaining deposit based on payments (refunds don't affect deposit)
            const adjustedRemainingDeposit = newPaymentData
                ? Math.round((remainingDepositAmount - newPaymentData.amount) * 100) / 100
                : Math.round(remainingDepositAmount * 100) / 100;

            // Determine if booking status should be updated
            let shouldUpdateBookingStatus = false;
            let newBookingStatus: string | undefined = undefined;

            if (adjustedRemainingDeposit <= 0 && depositTotal > 0) {
                shouldUpdateBookingStatus = true;
                newBookingStatus = "Confirmed";
            } else if (invoiceFormData.depositRequired && depositTotal > 0 && adjustedRemainingDeposit > 0) {
                shouldUpdateBookingStatus = true;
                newBookingStatus = "Provisional";
            }

            const updateData = {
                customerId: invoiceFormData.customerId,
                firstName: invoiceFormData.firstName,
                lastName: invoiceFormData.lastName,
                email: invoiceFormData.email,
                phone: invoiceFormData.phone,
                invoiceDate: new Date(invoiceFormData.invoiceDate),
                dueDate: new Date(invoiceFormData.dueDate),
                purchaseOrderNumber: invoiceFormData.poNumber,
                requiredDeposit: invoiceFormData.depositRequired,
                depositDueDate: invoiceFormData.depositRequired && invoiceFormData.depositDueDate ? new Date(invoiceFormData.depositDueDate) : undefined,
                notes: notes,
                updateBookingStatus: shouldUpdateBookingStatus,
                newBookingStatus: newBookingStatus,
                items: invoiceItems.map(item => ({
                    jobId: item.jobId ? parseInt(item.jobId) : undefined,
                    nominalCodeId: item.nominalCode || undefined,
                    description: item.description,
                    quantity: item.qty,
                    unitCost: Math.round(item.price * 100),
                    vat: item.vatPercent.toString(),
                    vatType: "Standard",
                    totalAmount: Math.round(item.total * 100)
                })),
                // Include new payment if exists
                ...(newPayment && { payments: [newPayment] }),
                // Include new refund if exists
                ...(newRefund && { refunds: [newRefund] }),
                // Include existing refunds
                // ...(refunds.length > 0 && {
                //     refunds: refunds.map(refund => ({
                //         amount: Math.abs(refund.amount), // Store refunds as positive amounts (in pence)
                //         paymentDate: refund.date,
                //         paymentType: refund.modeOfPayment, // Preserve original payment method
                //         status: "refund", // Use status field to indicate this is a refund
                //         // Create proper notes format, avoiding duplication
                //         notes: (() => {
                //             // If this is an existing refund with formatted notes, reconstruct properly
                //             const baseNotes = `REFUND: ${refund.reason} | Original payment: ${refund.modeOfPayment}`;
                //             return refund.notes && refund.notes.trim() !== ''
                //                 ? `${baseNotes} | ${refund.notes}`
                //                 : baseNotes;
                //         })()
                //     }))
                // })
            };

            const updatedInvoice = await updateInvoice({ invoiceId, data: updateData as any });

            // Update local state for payments/refunds if new ones were added
            if (newPaymentData && newPayment) {
                setPayments(prevPayments => [...prevPayments, {
                    date: newPaymentData.date,
                    amount: newPayment.amount,
                    modeOfPayment: newPaymentData.modeOfPayment,
                    paymentType: "Payment",
                    notes: newPaymentData.notes || "",
                }]);
                setIsPaymentDialogOpen(false);
            }

            if (newRefundData && newRefund) {
                setRefunds(prevRefunds => [...prevRefunds, {
                    date: newRefundData.date,
                    amount: newRefund.amount,
                    modeOfPayment: newRefundData.modeOfPayment,
                    paymentType: "Refund",
                    reason: newRefundData.reason,
                    notes: newRefundData.notes || ""
                }]);
                setIsRefundDialogOpen(false);
            }

            // Show appropriate success message
            if (newPaymentData || newRefundData) {
                const action = newPaymentData ? "Payment" : "Refund";
                toast.success(`${action} recorded successfully`, {
                    description: "Remember to click Save to persist the changes."
                });
            } else {
                toast.success("Invoice updated successfully");
            }

            setHasUnsavedChanges(false);
        } catch (error: any) {
            toast.error(`Failed to update invoice: ${error.message || "Unknown error"}`);
        } finally {
            setIsSaving(false);
        }
    };
    // Handle PDF download - Updated to use the same professional template as email
    const handleDownloadPDF = async () => {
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
    };

    // Add a handleReset function
    const handleReset = () => {
        if (invoiceData) {
            // Reset form to initial values from invoiceData
            const formattedInvoiceData = {
                customerId: invoiceData.customerId,
                customerName: invoiceData.customer?.name || "",
                firstName: invoiceData.customer?.firstName || "",
                lastName: invoiceData.customer?.lastName || "",
                email: invoiceData.customer?.email || "",
                phone: invoiceData.customer?.phone || "",
                businessName: invoiceData.business?.name || "",
                invoiceDate: invoiceData.invoiceDate ? new Date(invoiceData.invoiceDate).toISOString() : new Date().toISOString(),
                dueDate: invoiceData.dueDate ? new Date(invoiceData.dueDate).toISOString() : new Date().toISOString(),
                depositRequired: invoiceData.requiredDeposit !== undefined ? invoiceData.requiredDeposit : operatorSettings?.depositRequired || false,
                depositDueDate: invoiceData.depositDueDate ? new Date(invoiceData.depositDueDate).toISOString() : new Date().toISOString(),
                poNumber: invoiceData.purchaseOrderNumber || "",
                contactName: operatorSettings?.companyName || "",
                phoneNumber: operatorSettings?.phone || "",
                registrationNumber: operatorSettings?.registrationNo || invoiceData.customer.registrationNumber || "",
                vatNumber: operatorSettings?.vatNumber || invoiceData.customer.vatNumber || "",
                address: invoiceData.customer.addressLine1
                    ? formatAddress(invoiceData.customer, ['addressLine1', 'city', 'country'])
                    : operatorSettings ? formatAddress(operatorSettings, ['address', 'city', 'country']) : "",
                logoSrc: operatorSettings?.logoUrl || "/SavariLogo.svg"
            };

            setInvoiceFormData(formattedInvoiceData);
            setNotes(invoiceData.notes || "");

            // Reset invoice items
            let tableItems = [];
            if (invoiceData.items && invoiceData.items.length > 0) {
                tableItems = invoiceData.items.map((item: any, index: number) => {
                    // Find the matching journey for this job
                    const matchingJourney = invoiceData.journeys?.find(
                        (journey: any) => journey.jobId === item.jobId
                    );

                    // Format the date as string
                    const formattedDate = matchingJourney?.collectionAddress?.departureDate ?
                        format(new Date(matchingJourney.collectionAddress.departureDate), "EEEE, dd MMMM yyyy, HH:mm") : '';

                    // Get addresses from the journey if available
                    const collectionAddress = matchingJourney?.collectionAddress ?
                        `${matchingJourney.collectionAddress.name || matchingJourney.collectionAddress.firstLineAddress}` :
                        '';

                    const destinationAddress = matchingJourney?.destinationAddress ?
                        `${matchingJourney.destinationAddress.name || matchingJourney.destinationAddress.firstLineAddress}` :
                        '';

                    // Construct the description
                    let description = '';
                    if (collectionAddress && destinationAddress) {
                        description = `${collectionAddress} to ${destinationAddress}`;
                    } else {
                        description = item.description;
                    }

                    // Create the formatted nominal code display string if available
                    const nominalCodeDisplay = item.nominalCode ?
                        `${item.nominalCode.nominalNumber} - ${item.nominalCode.title}` :
                        item.nominalCodeId || "";

                    return {
                        id: index.toString(),
                        jobId: item.jobId?.toString() || "",
                        description: description,
                        dateTime: formattedDate,
                        qty: item.quantity || 0,
                        price: (item.unitCost || 0) / 100,
                        vatPercent: parseFloat(item.vat || "0"),
                        total: (item.totalAmount || 0) / 100,
                        nominalCode: item.nominalCodeId || "",
                        nominalCodeDisplay: nominalCodeDisplay
                    };
                });

                setInvoiceItems(tableItems);
            }

            // Reset payments and convert from cents to display currency
            let existingPayments = [];
            if (invoiceData.payments && invoiceData.payments.length > 0) {
                existingPayments = invoiceData.payments.map((payment: any) => ({
                    date: new Date(payment.paymentDate),
                    amount: fromCents(payment.amount), // Convert from cents to display currency
                    modeOfPayment: payment.paymentType
                }));
                setPayments(existingPayments);
            } else {
                setPayments([]);
            }

            // Recalculate totals with the newly reset data directly
            recalculateTotals(tableItems, existingPayments, formattedInvoiceData, []);

            toast.success("Changes reset successfully");
            setHasUnsavedChanges(false); // Change from true to false
            setHasUserChanges(false);

            // NEW: Clear sent invoice warning states when resetting
            setHasSentInvoiceChanges(false);
            setSentInvoiceWarningShown(false);

            setResetCounter(prev => prev + 1);
        }
    };

    // NEW: Enhanced save with sent invoice confirmation
    const handleSaveWithConfirmation = async () => {
        // Check if this is a sent invoice being modified
        if (invoiceData?.sentAt && hasSentInvoiceChanges) {
            const confirmed = window.confirm(
                `This invoice was already sent to the customer on ${new Date(invoiceData.sentAt).toLocaleDateString()}.\n\n` +
                `Saving these changes will create a discrepancy between what was sent and what's currently saved.\n\n` +
                `Are you sure you want to save these changes?`
            );

            if (!confirmed) {
                return;
            }
        }

        return handleSave();
    };

    // Handle save and send action
    const handleSaveAndSend = async () => {
        try {
            await handleSaveWithConfirmation();
            // After successful save, redirect to email page
            router.push(`/tms/email?type=invoice&id=${invoiceId}`);
        } catch (error) {
        }
    };

    // Show loading state
    if (isLoading) {
        return (
            // <section className="flex justify-center items-center h-[50vh]">
            //     <div className="text-center">
            //         <p className="text-lg font-medium">Loading invoice...</p>
            //     </div>
            // </section>
            <InvoiceEditSkeleton />
        );
    }

    // Show error state
    if (error && !invoiceData) {
        return (
            <section className="flex justify-center items-center h-[50vh]">
                <div className="text-center">
                    <p className="text-lg font-medium text-red-500">Error loading invoice</p>
                    <p className="text-sm text-gray-500 mt-2">
                        {error instanceof Error ? error.message : 'Unknown error occurred'}
                    </p>
                    <Button
                        className="mt-4"
                        onClick={() => router.push('/tms/finance/invoices')}
                    >
                        Return to Invoices
                    </Button>
                </div>
            </section>
        );
    }

    return (
        <section>
            {/* Invoice header with ID and number */}
            <div className="border rounded-md p-6 mb-6 bg-slate-100 min-h-[120px] flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center min-w-[120px]">
                    <BackToBookingButton
                        invoiceId={invoiceId}
                        variant="button"
                    />
                </div>
                <div className="flex flex-col items-center gap-2 flex-1">
                    <p className="text-2xl font-bold uppercase text-center">
                        {invoiceData?.invoiceNumber || `Invoice #${invoiceId}`}
                    </p>

                    {/* Invoice Status Badge */}
                    {invoiceData?.status && (
                        <div className="flex items-center gap-2">
                            <div className={`
                                px-3 py-1.5 rounded-full text-sm font-semibold text-center min-w-[100px]
                                ${invoiceData.status === INVOICE_STATUS.PAID ? 'bg-green-100 text-green-800 border border-green-200' :
                                    invoiceData.status === INVOICE_STATUS.UNPAID ? 'bg-yellow-100 text-yellow-800 border border-yellow-200' :
                                        invoiceData.status === INVOICE_STATUS.PART_PAID || invoiceData.status === INVOICE_STATUS.PARTIALLY_PAID ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                            invoiceData.status === INVOICE_STATUS.OVERDUE ? 'bg-red-100 text-red-800 border border-red-200' :
                                                invoiceData.status === INVOICE_STATUS.VOIDED ? 'bg-gray-100 text-gray-800 border border-gray-200' :
                                                    invoiceData.status === INVOICE_STATUS.OVERPAID ? 'bg-purple-100 text-purple-800 border border-purple-200' :
                                                        'bg-gray-100 text-gray-800 border border-gray-200'
                                }`}>
                                {invoiceData.status === INVOICE_STATUS.PART_PAID ? 'PARTIALLY PAID' :
                                    invoiceData.status === INVOICE_STATUS.PARTIALLY_PAID ? 'PARTIALLY PAID' :
                                        invoiceData.status.replace('_', ' ').toUpperCase()}
                            </div>
                        </div>
                    )}
                </div>
                <div className="min-w-[120px]"></div> {/* Spacer for centering */}
            </div>

            {invoiceData?.status === INVOICE_STATUS.VOIDED && (
                <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-6">
                    <p className="text-red-700 text-sm">
                        <span className="font-medium">Invoice voided:</span> This invoice has been canceled and cannot be modified.
                    </p>
                </div>
            )}

            {/* NEW: Warning for changes to sent invoices */}
            {invoiceData?.sentAt && hasSentInvoiceChanges && (
                <div className="bg-amber-50 border border-amber-200 rounded-md p-4 mb-6">
                    <div className="flex items-start">
                        <div className="flex-shrink-0">
                            <svg className="w-5 h-5 text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <h3 className="text-sm font-medium text-amber-800">
                                Invoice Modified After Sending
                            </h3>
                            <div className="mt-2 text-sm text-amber-700">
                                <p>
                                    This invoice was sent to the customer on{' '}
                                    <span className="font-medium">
                                        {new Date(invoiceData.sentAt).toLocaleDateString()}
                                    </span>{' '}
                                    but has been modified since then. The customer received different information than what's currently saved.
                                </p>
                                <div className="mt-3 flex flex-wrap gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="bg-white hover:bg-amber-50 border-amber-300 text-amber-800"
                                        onClick={() => router.push(`/tms/email?type=invoice&id=${invoiceId}`)}
                                    >
                                        Send Updated Invoice
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="bg-white hover:bg-amber-50 border-amber-300 text-amber-800"
                                        onClick={handleReset}
                                    >
                                        Revert Changes
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Main content - Full width form */}
            <div className="w-full">
                <InvoiceForm
                    key={`invoice-form-${invoiceId}`}
                    defaultValues={{
                        customerName: invoiceFormData.customerName || '',
                        businessName: invoiceFormData.businessName,
                        invoiceDate: invoiceFormData.invoiceDate ? new Date(invoiceFormData.invoiceDate) : new Date(),
                        dueDate: invoiceFormData.dueDate ? new Date(invoiceFormData.dueDate) : new Date(),
                        depositRequired: invoiceFormData.depositRequired || false,
                        depositDueDate: invoiceFormData.depositDueDate ? new Date(invoiceFormData.depositDueDate) : undefined,
                        poNumber: invoiceFormData.poNumber
                    }}
                    resetKey={resetCounter}
                    onSubmit={handleSubmit}
                    onChange={handleFormChange}
                    businessData={invoiceData?.business}
                    journeys={invoiceData?.journeys}
                    customerData={localCustomer ? {
                        id: localCustomer.id,
                        firstName: localCustomer.firstName || "",
                        lastName: localCustomer.lastName || "",
                        email: localCustomer.email || "",
                        phone: localCustomer.phone || "",
                        businessId: localCustomer.businessId || "",
                        addressLine1: localCustomer.addressLine1 || "",
                        addressLine2: localCustomer.addressLine2 || "",
                        city: localCustomer.city || "",
                        postcode: localCustomer.postcode || "",
                        country: localCustomer.country || "",
                        notes: localCustomer.notes || "",
                        status: localCustomer.status ?? true,
                    } : undefined}
                    businesses={businesses}
                    onCustomerUpdate={refetchInvoiceData} // Pass the refetch function
                />
            </div>

            {/* Invoice Items Table */}
            <div className="mt-6">
                <InvoiceTable
                    key={`invoice-items-${invoiceItems.length}`}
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
                                                                Reason: {item.notes}
                                                            </div>
                                                        )}
                                                        {item.paymentDate && (
                                                            <div className="text-sm text-gray-600">
                                                                Refunded on {item.paymentDate}
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : item.type === 'deposit-due' ? (
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-red-600">⚠️</span>
                                                        <span className="font-bold">{item.label}</span>
                                                    </div>
                                                ) : (
                                                    item.label
                                                )}
                                            </div>
                                            <div className={`
                                                flex items-center gap-2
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
                                                <span>
                                                    {currencySign}{item.type === ('payment' as InvoiceTotalType) ? `-${item.amount.toFixed(2)}` : item.type === ('refund' as InvoiceTotalType) ? `+${item.amount.toFixed(2)}` : item.amount.toFixed(2)}
                                                </span>
                                                {item.type === 'final-total' && (
                                                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                                                )}
                                                {item.type === 'deposit-due' && (
                                                    <div className="flex items-center gap-1">
                                                        <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                                                        <span className="text-xs font-bold text-red-600">DUE</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {item.type === ('payment' as InvoiceTotalType) && item.notes && (
                                            <div className="mt-2 ml-6 p-3 bg-blue-50 border-l-4 border-blue-300 rounded-r-lg">
                                                <div className="text-sm text-blue-800">
                                                    <span className="font-semibold">Payment Note:</span> {item.notes}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )
                            ))}

                            {/* Action Buttons */}
                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                                {invoiceData?.status !== INVOICE_STATUS.VOIDED && (
                                    <>
                                        <Button
                                            onClick={() => setIsRefundDialogOpen(true)}
                                            variant="outline"
                                            className="flex items-center gap-2 border-red-300 text-red-700 hover:bg-red-50 hover:border-red-400 shadow-sm transition-all duration-200"
                                            size="lg"
                                        >
                                            <MinusIcon className="w-5 h-5" />
                                            Add Refund
                                        </Button>
                                        <Button
                                            onClick={handleAddPayment}
                                            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-200"
                                            size="lg"
                                        >
                                            <PlusIcon className="w-5 h-5" />
                                            Add Payment
                                        </Button>
                                    </>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Dialog
                open={isPaymentDialogOpen}
                onOpenChange={(open) => {
                    setIsPaymentDialogOpen(open);
                    // Don't modify hasUnsavedChanges state here
                }}
            >
                <DialogContent className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Add Payment</DialogTitle>
                        <DialogDescription>
                            Record a new payment for this invoice
                        </DialogDescription>
                    </DialogHeader>
                    <PaymentForm
                        onSubmit={handlePaymentSubmit}
                        onCancel={() => setIsPaymentDialogOpen(false)}
                        currencySign={currencySign}
                        onSaveAll={handleSave} // Pass the handleSave function
                    />
                </DialogContent>
            </Dialog>

            <Dialog
                open={isRefundDialogOpen}
                onOpenChange={(open) => {
                    setIsRefundDialogOpen(open);
                    // Don't modify hasUnsavedChanges state here
                }}
            >
                <DialogContent className="max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Add Refund</DialogTitle>
                        <DialogDescription>
                            Record a refund for this invoice
                        </DialogDescription>
                    </DialogHeader>
                    <RefundForm
                        onSubmit={handleRefundSubmit}
                        onCancel={() => setIsRefundDialogOpen(false)}
                        currencySign={currencySign}
                        onSaveAll={handleSave}
                    />
                </DialogContent>
            </Dialog>

            {/* Hidden PDF component */}
            <div style={{ position: "absolute", left: "-9999px", top: 0, width: "1000px", height: "1000px", overflow: "hidden" }}>
                <InvoicePDF
                    ref={hiddenPdfRef}
                    invoiceData={invoiceFormData}
                    logoSrc={operatorSettings?.logoUrl || ''}
                    invoiceItems={invoiceItems}
                    invoiceTotals={invoiceTotals}
                    invoiceId={invoiceId.toString()}
                    notes={notes}
                    canDownload={true}
                    canView={true}
                    operatorData={operatorSettings as SettingsData} />
            </div>

            {/* Void Invoice Dialog */}
            <VoidInvoiceDialog
                isOpen={isVoidDialogOpen}
                onClose={() => setIsVoidDialogOpen(false)}
                onConfirm={confirmVoid}
                invoiceNumber={invoiceData?.invoiceNumber || ""}
                invoiceId={invoiceId}
                hasPayments={invoiceData?.payments ? invoiceData.payments.length > 0 : false}
                totalPaidAmount={invoiceData?.payments?.reduce((sum: number, payment: any) => sum + (payment.amount || 0), 0) || 0}
                currencySign={currencySign}
                isLoading={isSaving}
            />

            {/* UnsavedChangesBar - Always visible */}
            <UnsavedChangesBar
                hasChanges={hasUnsavedChanges}
                invoiceId={invoiceId}
                loading={isSaving}
                onSave={hasUnsavedChanges && invoiceData?.status !== INVOICE_STATUS.VOIDED ? handleSaveWithConfirmation : undefined}
                onReset={hasUnsavedChanges && invoiceData?.status !== INVOICE_STATUS.VOIDED ? handleReset : undefined}
                onVoid={!hasUnsavedChanges && invoiceData?.status !== INVOICE_STATUS.VOIDED ? handleVoid : undefined}
                onDownloadPDF={!hasUnsavedChanges ? handleDownloadPDF : undefined}
                onSaveAndSend={hasUnsavedChanges && invoiceData?.status !== INVOICE_STATUS.VOIDED ? handleSaveAndSend : undefined}
                onSendInvoice={!hasUnsavedChanges || invoiceData?.status === INVOICE_STATUS.VOIDED ? () => router.push(`/tms/email?type=invoice&id=${invoiceId}`) : undefined}
                isVoided={invoiceData?.status === INVOICE_STATUS.VOIDED}
            />
        </section>
    );
}

export default InvoicePage;