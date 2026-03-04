"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, FileTextIcon, Loader2, RefreshCw } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { InvoiceStatusBadge } from "~/components/features/finance/invoices/InvoiceStatusBadge";
import NewBookingBar from "~/components/features/jobs/bookings/NewBookingBar";
import { CustomerDetailsCard } from "~/components/features/jobs/shared/CustomerDetailsCard";
import CustomerFormDialog from "~/components/features/jobs/shared/CustomerFormDialog";
import { CustomerSection } from "~/components/features/jobs/shared/CustomerSection";
import DeclineReasonDialog from "~/components/features/jobs/shared/DeclineReasonDialog";
import DefaultFloatingBar from "~/components/features/jobs/shared/DefaultFloatingBar";
import { JobPresence } from "~/components/features/jobs/shared/JobPresence";
import JobSection from "~/components/features/jobs/shared/JobSection";
import { LiveCommentsSidebar } from "~/components/features/jobs/shared/LiveComments";
import UnsavedChangesFloatingBar from "~/components/features/jobs/shared/UnsavedChangesFloatingBar";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "~/components/ui/dropdown-menu";
import { Form } from "~/components/ui/form";
import { Skeleton } from "~/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { createNewAddress } from "~/constants/jobs";
import { useAddCustomer, useSources } from "~/hooks";
import { useActiveOperator, useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useRecheckBookingStatus } from "~/hooks/queries/use-booking-status";
import { useBusiness, useBusinesses } from "~/hooks/queries/use-businesses";
import { useCustomer, useCustomers, useEditCustomer } from "~/hooks/queries/use-customers";
import { useBookingInvoiceSync, useCreateAdditionalInvoice, useVoidAndRecreateInvoice } from "~/hooks/queries/use-invoice-sync";
import { useCheckInvoiceForJob, useInvoicesForJob, useJobForInvoice, useVoidInvoice } from "~/hooks/queries/use-invoices";
import {
    useJob,
    useUpdateJob,
    useUpdateJobStatus,
} from "~/hooks/queries/use-jobs";
import { useJobCustomerData } from "~/hooks/queries/use-jobs-optimized";
import { useNavigationBlock } from "~/hooks/use-navigation-block";
import { useFeatureFlags } from "~/hooks/useFeatureFlags";
import { fromCents } from "~/lib/utils/financial";
import type { CreateCustomerData } from "~/lib/validations/customer";
import {
    createJobSchema,
    createQuoteDefaultValue,
    type TransformedJob,
} from "~/lib/validations/jobs";
import type { BusinessQueryParams } from "~/server/business";
import { updateJobDeclineReason } from "~/server/jobs";
import type { Customer } from "~/types";
// Utility function to convert TransformedJob to form data
function transformJobToFormData(
    job: TransformedJob,
): z.infer<typeof createJobSchema> {
    const transformAddress = (addr: any) => {
        if (!addr) return null;
        return {
            ...addr,
            arrivalDate: addr.arrivalDate,
            departureDate: addr.departureDate,
        };
    };

    return {
        id: job.id,
        customerId: job.customerId,
        sourceId: job.sourceId,
        customerReference: job.customerReference || "",
        quoteStatus: job.quoteStatus as any,
        bookingStatus: job.bookingStatus as any,
        jobDate: job.jobDate as Date,
        type: job.type as any,
        totalPrice: job.totalPrice,
        prefix: job.prefix || "",
        vehicleClassId: job.vehicleClassId,
        journeyTypeId: job.journeyTypeId,
        luggageId: job.luggageId || "",
        notes: job.notes || "",
        journeys: job.journeys.map((journey) => ({
            id: journey.id,
            return: journey.return,
            distance: journey.distance,
            time: journey.time,
            name: journey.name,
            totalPrice: journey.totalPrice || 0,
            flightNumber: journey.flightNumber,
            isFlightEnabled: journey.isFlightEnabled,
            collection:
                transformAddress(journey.collection) ||
                createNewAddress({ feedName: "Collection" }),
            destination:
                transformAddress(journey.destination) ||
                createNewAddress({ feedName: "Destination" }),
            stops: journey.stops?.map(transformAddress).filter(Boolean) || [],
            returnCollection: transformAddress(journey.returnCollection) || undefined,
            returnDestination:
                transformAddress(journey.returnDestination) || undefined,
            returnStops:
                journey.returnStops?.map(transformAddress).filter(Boolean) || [],
            movements: journey.movements?.map(movement => ({
                ...movement,
                totalVatPrice: fromCents(movement.totalVatPrice),
            })) || [],
        })),
    };
}

// Utility function to calculate earliest job date from journeys
function calculateEarliestJobDate(journeys: any[]): Date | null {
    if (!journeys || journeys.length === 0) return null;

    let earliestDate: Date | null = null;

    journeys.forEach((journey: any, index: number) => {
        const arrivalDateValue = journey.collection?.arrivalDate;

        if (arrivalDateValue != null && arrivalDateValue !== "") {
            // Handle both Date objects and string representations
            const arrivalDate =
                arrivalDateValue instanceof Date
                    ? arrivalDateValue
                    : new Date(arrivalDateValue);

            // Validate that the date is actually valid
            if (!isNaN(arrivalDate.getTime())) {
                if (!earliestDate || arrivalDate < earliestDate) {
                    earliestDate = arrivalDate;
                }
            } else {
                console.warn(
                    `Invalid arrivalDate found for Journey ${index + 1}:`,
                    arrivalDateValue,
                );
            }
        }
    });

    return earliestDate;
}

// Utility function to get prioritized error messages for validation
function getFirstErrorMessage(errors: any): string | null {
    // Priority 1: Customer tab information (customerId or sourceId missing)
    if (errors.customerId || errors.sourceId) {
        return "Fill all information of customer tab";
    }

    // Priority 2: Job info (vehicleClassId, journeyTypeId, luggageId)
    if (errors.vehicleClassId || errors.journeyTypeId || errors.luggageId) {
        return "Please fill in job info";
    }

    // Priority 3: Check if there are journey errors (but not movements specifically)
    if (errors.journeys && Array.isArray(errors.journeys)) {
        let hasNonMovementErrors = false;
        let hasMovementErrors = false;

        for (const journeyError of errors.journeys) {
            if (journeyError && typeof journeyError === 'object') {
                // Check for any errors other than movements
                for (const [key, value] of Object.entries(journeyError)) {
                    if (key !== 'movements' && value) {
                        hasNonMovementErrors = true;
                        break;
                    }
                    if (key === 'movements' && value) {
                        hasMovementErrors = true;
                    }
                }
                if (hasNonMovementErrors) break;
            }
        }

        // Priority 3: Journey information errors (excluding movements)
        if (hasNonMovementErrors) {
            return "Some Information is missing in your journeys";
        }

        // Priority 4: Movement errors specifically
        if (hasMovementErrors) {
            return "There should must be one movement in each journey";
        }
    }

    // If no specific errors found, return null
    return null;
}

export default function EditQuotePage() {
    const params = useParams();
    const router = useRouter();
    const jobId = Number(params.jobId);
    const { isDeveloperMode } = useFeatureFlags();
    const currencySign = useOperatorCurrencySign();

    const { data: job, isLoading, error, refetch: refetchData } = useJob(jobId);

    // Show loading skeleton immediately while job data loads
    if (isLoading || !job) {
        return (
            <div className="container mx-auto p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <Skeleton className="h-8 w-48" />
                    <div className="flex gap-2">
                        <Skeleton className="h-10 w-32" />
                        <Skeleton className="h-10 w-24" />
                    </div>
                </div>

                <div className="grid gap-6">
                    <div className="space-y-4">
                        <Skeleton className="h-6 w-32" />
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Skeleton className="h-32" />
                            <Skeleton className="h-32" />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-48" />
                    </div>

                    <div className="space-y-4">
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-64" />
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="container mx-auto p-6">
                <Alert>
                    <AlertDescription>
                        Error loading booking: {error.message}
                    </AlertDescription>
                </Alert>
            </div>
        );
    }

    return <EditBookingContent job={job} jobId={jobId} currencySign={currencySign} onJobUpdate={refetchData} />;
}

// Separate component for the actual content after job data loads
function EditBookingContent({ job, jobId, currencySign, onJobUpdate }: { job: TransformedJob; jobId: number; currencySign: string; onJobUpdate: () => void }) {
    const router = useRouter();
    const { isDeveloperMode } = useFeatureFlags();
    const activeOperator = useActiveOperator();

    const form = useForm<z.infer<typeof createJobSchema>>({
        resolver: zodResolver(createJobSchema),
        defaultValues: createQuoteDefaultValue,
    });

    // Invoice sync status - track when booking and invoice are out of sync  
    // Pass current total price for real-time comparison
    const currentTotalPrice = form.watch("totalPrice") || 0;
    const {
        data: syncStatus,
        isLoading: isSyncLoading,
        refetch: refetchSyncStatus
    } = useBookingInvoiceSync(jobId, currentTotalPrice);



    const [activeTab, setActiveTab] = useState("customer");
    const [formOpen, setFormOpen] = useState(false);

    const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

    const [shouldShake, setShouldShake] = useState(false);
    const [isDataLoaded, setIsDataLoaded] = useState(false);
    const [lastSavedFormData, setLastSavedFormData] = useState<z.infer<
        typeof createJobSchema
    > | null>(null);
    const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
    const [prefilledEmail, setPrefilledEmail] = useState<string | undefined>(undefined);

    // Invoice-related state
    const [invoiceExists, setInvoiceExists] = useState(false);
    const [invoiceId, setInvoiceId] = useState<number | null>(null);
    const [invoiceDataLoaded, setInvoiceDataLoaded] = useState(false);

    // Grouped invoice warning dialog state
    const [showGroupedInvoiceWarning, setShowGroupedInvoiceWarning] = useState(false);

    // Price change detection state
    const [originalTotalPrice, setOriginalTotalPrice] = useState<number | null>(null);
    const [requiresInvoiceRecreation, setRequiresInvoiceRecreation] = useState(false);

    // Track form changes for unsaved changes detection
    const hasChanges = form.formState.isDirty;

    // Navigation blocking
    const { allowNavigation } = useNavigationBlock({
        hasUnsavedChanges: hasChanges,
        onNavigationAttempt: () => {
            setShouldShake(true);
            setTimeout(() => setShouldShake(false), 500);
        },
        confirmMessage: "You have unsaved booking changes. Are you sure you want to leave without saving?"
    });

    const [queryParams, setQueryParams] = useState<Partial<BusinessQueryParams>>({
        status: true,
        page: 1,
        limit: 10,
    });

    const [customerQueryParams, setCustomerQueryParams] = useState({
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

    const stableCustomerQueryParams = useMemo(
        () => customerQueryParams,
        [customerQueryParams],
    );

    const businessesQuery = useBusinesses(stableQueryParams);
    const businesses = businessesQuery.data?.data || [];
    const { data: sources = [], isLoading: isLoadingSources } = useSources();
    const customersQuery = useCustomers(stableCustomerQueryParams);
    const customers = customersQuery.data?.data || [];
    const addMutation = useAddCustomer();
    const editCustomerMutation = useEditCustomer();
    const updateJobMutation = useUpdateJob();
    // const voidAndRecreateMutation = useVoidAndRecreateInvoice();
    const { mutateAsync: updateJobStatus, isPending: isUpdatingStatus } =
        useUpdateJobStatus();
    // Efficiently load only invoices for this specific job
    const { data: jobInvoices, isLoading: isLoadingInvoices } = useInvoicesForJob(jobId);

    const { mutateAsync: voidInvoice } = useVoidInvoice();

    // Add automatic booking status rechecking
    const { mutateAsync: recheckBookingStatus } = useRecheckBookingStatus();

    // Get customer and business data for email validation
    const { data: jobCustomer, isLoading: isLoadingJobCustomer } = useCustomer(job?.customerId);
    const { data: jobBusiness, isLoading: isLoadingJobBusiness } = useBusiness(jobCustomer?.businessId);

    // Automatically recheck booking status when component mounts
    useEffect(() => {
        if (job && jobId) {
            // Only recheck if the booking is in a potentially stale state
            const potentiallyStaleStatuses = ["Provisional", "Confirmed"];
            if (potentiallyStaleStatuses.includes(job.bookingStatus)) {
                recheckBookingStatus({ jobId })
                    .then(() => {
                        // Status recheck completed - form will be updated via query invalidation
                    })
                    .catch((error) => {
                        // Silently handle errors - don't disrupt user experience for status checks
                        console.log('Status recheck failed:', error);
                    });
            }
        }
    }, [job?.id, job?.bookingStatus, recheckBookingStatus, jobId]);

    // Also get job-specific invoice data for better detection
    const { data: jobInvoiceData, isLoading: isLoadingJobInvoice } = useJobForInvoice(jobId);

    // Use dedicated hook to check if invoice exists
    const { data: invoiceCheckData, isLoading: isLoadingInvoiceCheck } = useCheckInvoiceForJob(jobId);

    // ⚡ PERFORMANCE OPTIMIZATION: Use optimized hook for parallel customer/business loading
    // This eliminates waterfall dependencies and speeds up CustomerDetailsCard loading
    const { customer, business: customerBusiness } = useJobCustomerData(job?.customerId);

    // TanStack Query mutations for invoice operations
    const createAdditionalInvoiceMutation = useCreateAdditionalInvoice();
    const voidAndRecreateInvoiceMutation = useVoidAndRecreateInvoice();

    // ADD: Variables for multi-invoice view are already defined above (currentTotalPrice, etc.)


    const [priceChanged, setPriceChanged] = useState(false);
    const [originalPrice, setOriginalPrice] = useState(job.totalPrice);
    const [isRegeneratingInvoice, setIsRegeneratingInvoice] = useState(false);
    // Update your invoice useEffect to also store the active invoice
    useEffect(() => {
        if (invoiceDataLoaded && invoiceExists && originalTotalPrice === null) {
            // Set the original price from the active invoice
            // FIXED: Use invoiceTotal instead of activeInvoiceTotal to match API response
            if (syncStatus?.invoiceTotal) {
                setOriginalTotalPrice(syncStatus.invoiceTotal);
            }
        }
    }, [invoiceDataLoaded, invoiceExists, originalTotalPrice, syncStatus]);

    // Monitor price changes to determine if invoice recreation is needed
    useEffect(() => {
        if (invoiceExists && originalTotalPrice !== null && currentTotalPrice) {
            const priceHasChanged = Math.abs(currentTotalPrice * 100 - originalTotalPrice) > 1; // Compare in pence

            // DEBUG: Add logging to help troubleshoot price change detection
            console.log('🔍 Price Change Detection:', {
                invoiceExists,
                originalTotalPrice,
                currentTotalPrice,
                currentTotalPricePence: currentTotalPrice * 100,
                difference: Math.abs(currentTotalPrice * 100 - originalTotalPrice),
                priceHasChanged,
                requiresRecreation: priceHasChanged
            });

            setRequiresInvoiceRecreation(priceHasChanged);
        } else {
            setRequiresInvoiceRecreation(false);
        }
    }, [currentTotalPrice, originalTotalPrice, invoiceExists]);

    // Get invoice payment details for status display
    const activeInvoice = useMemo(() => {
        if (!jobInvoices || !invoiceId) return null;
        return jobInvoices.find((invoice: any) => invoice.id === invoiceId);
    }, [jobInvoices, invoiceId]);

    useEffect(() => {
        if (isLoadingInvoices || isLoadingJobInvoice) {
            setInvoiceDataLoaded(false);
            return;
        }

        const bookingId = form?.watch("id");

        // First check if jobInvoiceData indicates an existing invoice
        if (jobInvoiceData && jobInvoiceData.hasExistingInvoice) {
            setInvoiceExists(true);
            setInvoiceId(jobInvoiceData.existingInvoiceId || null);
            setInvoiceDataLoaded(true);
            return;
        }

        // Fallback: Check through job invoices
        const hasMatchingJobId = jobInvoices && jobInvoices.length > 0;

        if (hasMatchingJobId) {
            const matchingInvoice = jobInvoices.find(
                (invoice: any) => invoice.status?.toLowerCase() !== "voided"
            );
            setInvoiceExists(true);
            setInvoiceId(matchingInvoice?.id || null);
        } else {
            setInvoiceExists(false);
            setInvoiceId(null);
        }

        setInvoiceDataLoaded(true);
    }, [jobInvoices, jobInvoiceData, isLoadingInvoices, isLoadingJobInvoice, form]);


    const handleSyncResolved = useCallback(() => {
        refetchSyncStatus();
        // Refetch invoices data after sync resolution
    }, [refetchSyncStatus]);

    // Check if customer has grouped invoice before creating invoice
    const checkCustomerAndCreateInvoice = useCallback(() => {
        // SAME PATTERN AS SEND LOGIC: Use proper customer and business data
        const customerId = job?.customerId;
        const customerBusinessId = jobCustomer?.businessId;
        const business = jobBusiness;

        // Check if customer has grouped invoice enabled
        if (business?.groupedInvoice === true) {
            setShowGroupedInvoiceWarning(true);
        } else {
            router.push(`/tms/finance/invoices/create?jobId=${jobId}`);
        }
    }, [job?.customerId, jobCustomer, jobBusiness, router, jobId]);

    // Handle proceeding with invoice creation after warning
    const handleCreateInvoiceAnyway = useCallback(() => {
        setShowGroupedInvoiceWarning(false);
        router.push(`/tms/finance/invoices/create?jobId=${jobId}`);
    }, [router, jobId]);

    // Handle creating additional invoice for sent invoices (preserves audit trail)
    // This will save the booking first, then create the additional invoice
    const handleCreateAdditionalInvoice = useCallback(async () => {
        if (!invoiceId || !jobId) return;

        try {
            // First, save any pending changes to the booking
            if (hasChanges) {
                console.log('💾 Saving booking changes before creating additional invoice...');
                toast.info('Saving booking changes...');

                // Save the booking first
                const formData = form.getValues();
                const valid = await form.trigger();

                if (!valid) {
                    const errors = form.formState.errors;
                    const firstErrorMessage = getFirstErrorMessage(errors);
                    toast.error(firstErrorMessage || "Please fix validation errors before creating invoice");
                    return;
                }

                await updateJobMutation.mutateAsync({ jobId, data: formData });

                // Update the last saved form data and reset dirty state
                setLastSavedFormData(formData);
                form.reset(formData);

                toast.success("Booking saved. Creating additional invoice...");
            }

            console.log('🔄 Creating additional invoice for job:', jobId, 'original invoice:', invoiceId);

            const result = await createAdditionalInvoiceMutation.mutateAsync({
                jobId: Number(jobId),
                originalInvoiceId: invoiceId
            });

            console.log('✅ Additional invoice created:', result);

            if (result.newInvoiceId) {
                toast.success("Taking you to invoice #" + result.newInvoiceId + " to review and customize");
                console.log('🚀 Navigating to invoice:', `/tms/finance/invoices/${result.newInvoiceId}`);

                // Use window.location to ensure navigation happens
                window.location.href = `/tms/finance/invoices/${result.newInvoiceId}`;
            } else {
                console.log('❌ No newInvoiceId in result:', result);
                toast.success("Additional invoice created successfully");
            }

        } catch (error) {
            console.error('❌ Failed to create additional invoice:', error);
            toast.error('Failed to create additional invoice: ' + (error instanceof Error ? error.message : 'Unknown error'));
        }
    }, [invoiceId, jobId, createAdditionalInvoiceMutation, router, hasChanges, form, updateJobMutation, setLastSavedFormData]);

    // Handle voiding and recreating invoice for unsent invoices
    const handleVoidAndRecreateInvoice = useCallback(async () => {
        if (!invoiceId || !jobId) return;

        try {
            console.log('🔄 Voiding and recreating invoice for job:', jobId, 'invoice:', invoiceId);

            const result = await voidAndRecreateInvoiceMutation.mutateAsync({
                jobId: Number(jobId),
                oldInvoiceId: invoiceId
            });

            console.log('✅ Invoice voided and recreated:', result);

            if (result.newInvoiceId) {
                toast.success("Taking you to invoice #" + result.newInvoiceId + " to review and customize");

                // Use window.location to ensure navigation happens
                window.location.href = `/tms/finance/invoices/${result.newInvoiceId}`;
            } else {
                toast.success("Invoice voided and recreated successfully");
            }

        } catch (error) {
            console.error('❌ Failed to void and recreate invoice:', error);
            toast.error('Failed to void and recreate invoice: ' + (error instanceof Error ? error.message : 'Unknown error'));
        }
    }, [invoiceId, jobId, voidAndRecreateInvoiceMutation, router]);


    const handleRegenerateInvoice = async () => {
        try {
            setIsRegeneratingInvoice(true);

            // 1. Void the old invoice
            if (activeInvoice?.id) {
                await voidInvoice(activeInvoice.id);
            }

            // 2. Redirect with just the old invoice ID
            router.push(`/tms/finance/invoices/create?jobId=${form.getValues("id")}&regenerateFrom=${activeInvoice?.id}`);

        } catch (error) {
            toast.error(`Failed to regenerate invoice: ${error instanceof Error ? error.message : 'Unknown error'}`);
        } finally {
            setIsRegeneratingInvoice(false);
        }
    };

    useEffect(() => {
        if (job && !isDataLoaded) {
            const formData = transformJobToFormData(job);
            form.reset(formData);
            setLastSavedFormData(formData);
            setIsDataLoaded(true);
        }
    }, [job, isDataLoaded]); // Removed 'form' dependency to prevent infinite loops

    // Automatically calculate and set jobDate when journey arrival dates change
    const watchedJourneys = form.watch("journeys");

    useEffect(() => {
        // Only run this effect after the initial data is loaded to avoid overriding loaded data
        if (!isDataLoaded) return;

        const earliestDate = calculateEarliestJobDate(watchedJourneys);
        const currentJobDate = form.getValues("jobDate");

        // Only update if the calculated date is different from current
        if (
            earliestDate &&
            (!currentJobDate || earliestDate.getTime() !== currentJobDate.getTime())
        ) {
            form.setValue("jobDate", earliestDate, { shouldDirty: true });
        }
    }, [watchedJourneys, isDataLoaded]); // Removed 'form' dependency to prevent infinite loops

    const handleReset = useCallback(() => {
        // Reset to the last saved state if available, otherwise to the original job data
        if (lastSavedFormData) {
            form.reset(lastSavedFormData);
        } else if (job) {
            const formData = transformJobToFormData(job);
            form.reset(formData);
        }
    }, [form, job, lastSavedFormData]);

    const handleSave = useCallback(async () => {
        try {
            // Prevent saving if there are sync issues with existing invoice
            if (syncStatus && !syncStatus.inSync && syncStatus.activeInvoiceCount > 0) {
                if (syncStatus.canVoidAndRecreate) {
                    toast.error("Invoice amount mismatch detected. Please use 'Void & Recreate' to update the invoice.");
                } else if (syncStatus.requiresAdditionalInvoice) {
                    toast.error("Invoice amount mismatch detected. Please create an additional invoice for the difference.");
                } else {
                    toast.error("Invoice sync issue detected. Please resolve the invoice mismatch before saving.");
                }
                return;
            }

            // Block save for positive differences above £0.01 for sent invoices - force use of "Create Additional Invoice"
            if (syncStatus && syncStatus.hasBeenSent && !syncStatus.inSync) {
                const currentTotal = form.watch("totalPrice") || 0;
                const invoiceTotal = (syncStatus.invoiceTotal || 0) / 100;
                const difference = currentTotal - invoiceTotal;

                // If it's a positive difference (booking > invoice) above £0.01, block save
                if (difference > 0.01) {
                    const errorMessage = `Cannot save: Booking increased by £${difference.toFixed(2)}. Please use "Create Additional Invoice" to save and create the additional invoice.`;
                    toast.error(errorMessage);
                    throw new Error(errorMessage);
                }
            }

            if (!hasChanges) {
                return;
            }
            // First, ensure jobDate is calculated and set before validation
            const currentJourneys = form.getValues("journeys");

            // Fix empty journey names
            const fixedJourneys = currentJourneys.map(
                (journey: any, index: number) => {
                    if (!journey.name || journey.name.trim() === "") {
                        // Filter out journeys with "return" or "duplicated" in their names to get the next original journey number
                        const originalJourneys = currentJourneys.filter(
                            (j: any, i: number) => {
                                const name = j.name?.toLowerCase() || "";
                                return (
                                    !name.includes("return") &&
                                    !name.includes("duplicated") &&
                                    i <= index
                                );
                            },
                        );
                        const journeyNumber = originalJourneys.length;
                        return {
                            ...journey,
                            name: `Journey ${journeyNumber || 1}`,
                        };
                    }
                    return journey;
                },
            );

            // Update the form with fixed journey names
            form.setValue("journeys", fixedJourneys, { shouldDirty: true });

            // Then, ensure jobDate is calculated and set before validation
            const earliestDate = calculateEarliestJobDate(fixedJourneys);

            if (earliestDate) {
                form.setValue("jobDate", earliestDate, { shouldDirty: true });
                // Trigger validation for jobDate specifically to ensure it's updated
                await form.trigger("jobDate");
            }

            const formData = form.getValues();
            // Now validate the entire form
            const valid = await form.trigger();

            // Handle validation errors - show only the first error
            if (!valid) {
                const errors = form.formState.errors;
                const firstErrorMessage = getFirstErrorMessage(errors);

                if (firstErrorMessage) {
                    toast.error(firstErrorMessage);
                } else {
                    toast.error("Please fill in all required fields");
                }

                return;
            }

            // If validation passes, proceed with the update
            await updateJobMutation.mutateAsync({ jobId, data: formData });

            // Update the last saved form data
            setLastSavedFormData(formData);

            const currentPrice = form.watch("totalPrice")

            if (currentPrice !== originalPrice) {
                setPriceChanged(true);
            }

            // Reset form dirty state
            form.reset(formData);

            toast.success("Booking updated successfully");
        } catch (error) {
            // Display the specific error message from the backend
            const errorMessage =
                error instanceof Error ? error.message : "Failed to update quote";
            toast.error(errorMessage);
        }
    }, [form, jobId, updateJobMutation, requiresInvoiceRecreation]);


    // const handleViewInvoice = useCallback(() => {
    //     console.log("invoiceId", invoiceId)
    //     if (invoiceId) {
    //         console.log("router", invoiceId)
    //         router.push(`/tms/finance/invoices/${invoiceId}`);
    //     }
    // }, [invoiceId]);


    const handleViewInvoice = useCallback(async () => {
        try {
            await handleSave();

            const isValid = await form.trigger();
            if (!isValid) return;

            console.log('isValid', isValid)

            console.log("invoiceId", invoiceId)

            if (onJobUpdate) {
                onJobUpdate();
            }
            if (invoiceId) {
                console.log("router", invoiceId)
                router.push(`/tms/finance/invoices/${invoiceId}`);
            }
        } catch (error) {
            console.error("Failed to save before viewing invoice:", error);
        }
    }, [handleSave, invoiceId, onJobUpdate]);


    // Main handler for create invoice button
    const handleCreateInvoice = useCallback(async () => {
        // If there are unsaved changes, save first before creating invoice
        if (hasChanges) {
            try {
                await handleSave();
                toast.success("Booking saved successfully. Proceeding to create invoice...");
            } catch (error) {
                toast.error("Please save the booking before creating an invoice");
                setShouldShake(true);
                setTimeout(() => setShouldShake(false), 500);
                return;
            }
        }

        // Allow navigation after saving
        allowNavigation(() => {
            checkCustomerAndCreateInvoice();
        });
    }, [checkCustomerAndCreateInvoice, hasChanges, handleSave, allowNavigation]);

    async function handleSaveAndSend() {
        try {
            // First save the booking
            await handleSave();
        } catch (error) {
            // If save fails (e.g., validation error), don't proceed with email sending
            console.log('Save failed, aborting email send:', error);
            return;
        }

        // FIXED: Use proper customer and business data from hooks
        const jobId = form.getValues("id");
        const customerId = job?.customerId;
        const customerBusinessId = jobCustomer?.businessId;
        const business = jobBusiness;

        console.log('🔍 FIXED email validation check:', {
            customerId,
            customerBusinessId,
            hasBusiness: !!business,
            customerLoaded: !!customer,
            businessData: business ? {
                paymentTerms: business.paymentTerms,
                groupedInvoice: business.groupedInvoice,
                isGroupedInvoiceCustomer: business.paymentTerms === true && business.groupedInvoice === true
            } : null
        });

        // SIMPLE CHECK: If customer has business with credit + grouped invoice = allow email
        if (customerBusinessId && business && business.paymentTerms === true && business.groupedInvoice === true) {
            console.log('🎉 Type 4 customer (Business + Credit + Grouped Invoice) - allowing email without invoice');
            router.push(`/tms/email?type=booking&id=${jobId}`);
            return;
        }

        // FAIL-SAFE: If customer has businessId but we can't load business data, allow email
        // This prevents blocking Type 4 customers due to data loading issues
        if (customerBusinessId && !business) {
            console.warn('⚠️ FAIL-SAFE: Customer has businessId but business not loaded - allowing email to prevent blocking Type 4 customers');
            router.push(`/tms/email?type=booking&id=${jobId}`);
            return;
        }

        // For customers without business (individual) or business without credit terms, require invoice
        // Type 3 customers (Business + Credit + No Grouped Invoice) are allowed to send emails once invoice exists
        if (!invoiceExists) {
            // Determine customer type for appropriate error message
            if (customerBusinessId && business && business.paymentTerms === true) {
                // Type 3 customer (Business + Credit + No Grouped Invoice) - should have invoice by now
                console.error('❌ Email blocked - Type 3 customer (Business + Credit) requires invoice first');
                toast.error('Please create an invoice first before sending booking confirmation to credit customers.');
            } else if (customerBusinessId) {
                // Type 2 customer (Business + No Credit) - require invoice
                console.error('❌ Email blocked - Type 2 customer (Business without credit) requires invoice first');
                toast.error('Please create an invoice first before sending booking confirmation to business customers without credit terms.');
            } else {
                // Type 1 customer (Individual) - require invoice
                console.error('❌ Email blocked - Type 1 customer (Individual) requires invoice first');
                toast.error('Please create an invoice first before sending booking confirmation to individual customers.');
            }
            return;
        }

        // Type 3 customers (Business + Credit + No Grouped Invoice) with invoice - allow email
        if (customerBusinessId && business && business.paymentTerms === true && business.groupedInvoice === false && invoiceExists) {
            console.log('🎉 Type 3 customer (Business + Credit + No Grouped Invoice) with invoice - allowing email');
            router.push(`/tms/email?type=booking&id=${jobId}`);
            return;
        }

        // Proceed with email sending if validation passes
        router.push(`/tms/email?type=booking&id=${jobId}`);
    }

    async function handleCancel() {
        setDeclineDialogOpen(true);
    }

    async function handleDeclineWithReason(reason: string) {
        try {
            // First, update the job status to Cancelled
            await updateJobStatus({
                jobId: form.getValues("id") as number,
                bookingStatus: "Cancelled",
            });

            // Then, update the decline reason
            const declineResult = await updateJobDeclineReason(
                form.getValues("id") as number,
                "booking",
                reason,
            );

            // Check if decline reason update failed
            if (!declineResult.success) {
                // If decline reason update failed, revert the status change
                try {
                    await updateJobStatus({
                        jobId: form.getValues("id") as number,
                        bookingStatus: form.getValues("bookingStatus") as
                            | "New"
                            | "Provisional"
                            | "Confirmed"
                            | "Cancelled",
                    });
                    toast.error(
                        `Failed to update decline reason: ${declineResult.error}. Status reverted.`,
                    );
                } catch (revertError) {
                    // If revert also fails, show critical error
                    toast.error(
                        `Critical error: Failed to update decline reason and couldn't revert status. Please contact support.`,
                    );
                }
                return;
            }

            // Only update UI state if both operations succeeded
            form.setValue("bookingDeclineReason", reason);
            form.setValue("bookingStatus", "Cancelled");
            setDeclineDialogOpen(false);
            toast.success("Booking cancelled successfully");
        } catch (error) {
            const errorMessage =
                error instanceof Error ? error.message : "Failed to cancel the booking";
            toast.error(errorMessage);
        }
    }

    // Handler to save booking and recreate invoice
    async function handleRecreateInvoice() {
        try {
            if (!invoiceId) {
                toast.error("No invoice found to recreate");
                return;
            }

            // First save the booking changes
            const formData = form.getValues();
            const valid = await form.trigger();

            if (!valid) {
                const errors = form.formState.errors;
                const firstErrorMessage = getFirstErrorMessage(errors);
                toast.error(firstErrorMessage || "Please fill in all required fields");
                return;
            }

            // Save the booking
            await updateJobMutation.mutateAsync({ jobId, data: formData });

            // Then void and recreate the invoice using direct API call
            const response = await fetch("/api/void-and-recreate-invoice", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ jobId, oldInvoiceId: invoiceId }),
            });

            if (!response.ok) {
                throw new Error("Failed to void and recreate invoice");
            }

            const result = await response.json();

            if (result.success && result.newInvoiceId) {
                // Update local state
                setOriginalTotalPrice(currentTotalPrice * 100); // Convert to pence
                setRequiresInvoiceRecreation(false);
                setInvoiceId(result.newInvoiceId);

                // Reset form dirty state
                form.reset(formData);
                setLastSavedFormData(formData);

                toast.success("Invoice voided and recreated successfully", {
                    description: `New invoice created with ID: ${result.newInvoiceId}`,
                });

                // Navigate to the new invoice
                router.push(`/tms/finance/invoices/${result.newInvoiceId}`);
            } else {
                toast.error("Failed to void and recreate invoice", {
                    description: result.error || "Unknown error occurred",
                });
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Failed to recreate invoice";
            toast.error(errorMessage);
        }
    }

    const handleTabChange = useCallback(
        async (tab: string) => {
            // Prevent double execution by checking if we're already on this tab
            if (activeTab === tab) {
                return;
            }

            try {
                // Only validate customer and source fields for tab switching
                // Users must fill these mandatory fields before accessing other tabs
                const customerValid = await form.trigger("customerId");
                const sourceValid = await form.trigger("sourceId");

                if (!customerValid || !sourceValid) {
                    toast.error("Fill all information of customer tab");
                    return; // Don't change tab
                }

                // If customer and source are valid, allow tab switching
                setActiveTab(tab);
            } catch (error) {
                // Handle any unexpected errors during validation
                console.error("Tab change validation error:", error);
            }
        },
        [form, activeTab],
    );

    const handleCreateCustomer = useCallback(
        async (values: CreateCustomerData) => {
            try {
                await addMutation.mutateAsync(values);
                setFormOpen(false);
            } catch (error) {
            }
        },
        [addMutation],
    );

    const handleEditCustomer = useCallback(
        async (values: CreateCustomerData) => {
            if (!editingCustomer?.id) return;
            try {
                await editCustomerMutation.mutateAsync({
                    id: editingCustomer.id,
                    data: values
                });
                setFormOpen(false);
                customersQuery.refetch(); // Refresh customer data
                // toast.success("Customer updated successfully");
                if (onJobUpdate) {
                    onJobUpdate();
                }
            } catch (error) {
                throw error;
            }
        },
        [editingCustomer, editCustomerMutation, customersQuery, onJobUpdate]
    );

    // Add missing total price recalculation function
    const recalculateJobTotalPrice = useCallback(() => {
        const journeys = form.getValues("journeys") || [];
        const totalJobPrice = journeys.reduce((sum: number, journey: any) => {
            return sum + (parseFloat(journey.totalPrice) || 0);
        }, 0);
        form.setValue("totalPrice", totalJobPrice, { shouldDirty: true });
    }, [form]);

    return (
        <main className="container mx-auto pb-4">
            <Tabs
                value={activeTab}
                onValueChange={handleTabChange}
                className="w-full"
            >



                <div className="from-background to-muted/20 border-border/50 space-y-4 border-b bg-gradient-to-r px-4 pt-2 pb-4">
                    {/* Top Header Row - Tabs and Actions */}
                    <div className="flex items-center justify-between">
                        <TabsList className="bg-muted/60 grid h-11 w-auto grid-cols-2 rounded-lg p-1 shadow-sm">
                            <TabsTrigger
                                className="data-[state=active]:bg-background cursor-pointer px-6 py-2 text-sm font-medium transition-all duration-200 data-[state=active]:shadow-sm"
                                value="customer"
                            >
                                Customer
                            </TabsTrigger>
                            <TabsTrigger
                                className="data-[state=active]:bg-background cursor-pointer px-6 py-2 text-sm font-medium transition-all duration-200 data-[state=active]:shadow-sm"
                                value="job-info"
                            >
                                Job Info
                            </TabsTrigger>
                        </TabsList>
                        <div className="flex items-center gap-3">
                            <JobPresence jobId={jobId} />
                            <LiveCommentsSidebar
                                jobId={jobId}
                                jobType="booking"
                                className="shadow-sm"
                            />
                        </div>
                    </div>

                    {priceChanged && invoiceDataLoaded && invoiceExists && invoiceId && (
                        <div className="mx-4 mb-4 mt-5 animate-fade-in">
                            <div className="border-l-4 border-amber-400 bg-amber-50 p-4 shadow-sm dark:border-amber-500 dark:bg-amber-900/20">
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex flex-1 items-start gap-3">
                                        <AlertTriangle className="h-5 w-5 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                                        <div>
                                            <h3 className="text-sm font-medium text-amber-800 dark:text-amber-200">
                                                Booking amount changed
                                            </h3>
                                            <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
                                                The total price has been updated from{" "}
                                                <span className="font-semibold">
                                                    {currencySign}
                                                    {originalPrice}
                                                </span>{" "}
                                                to{" "}
                                                <span className="font-semibold">
                                                    {currencySign}
                                                    {form.watch("totalPrice")}
                                                </span>
                                                . Please regenerate the invoice.
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={handleRegenerateInvoice}
                                        disabled={isRegeneratingInvoice}
                                        className="border-amber-300 bg-white text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:bg-amber-800/30 dark:text-amber-100 dark:hover:bg-amber-800/50"
                                    >
                                        {isRegeneratingInvoice ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Processing...
                                            </>
                                        ) : (
                                            <>
                                                <RefreshCw className="mr-2 h-4 w-4" />
                                                Regenerate Invoice
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>
                        </div>
                    )}


                    {/* Compact Header Row */}
                    <div className="bg-background/50 flex items-center justify-center rounded-lg p-2">
                        <div className="flex items-stretch justify-between w-full gap-6">
                            {/* Left: Booking Info Card */}
                            <div className="bg-white rounded-xl p-3 shadow-sm hover:shadow-md transition-all duration-200 flex-1 min-h-[120px]">
                                <div className="flex items-center justify-between h-full">
                                    {/* Booking Number & Price Group */}
                                    <div className="flex items-center gap-4">
                                        {/* Booking Number */}
                                        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 py-3 rounded-lg shadow-sm min-w-[120px] min-h-[70px] flex flex-col justify-center">
                                            <div className="text-xs font-medium opacity-90">Booking #</div>
                                            <div className="text-lg font-bold">
                                                {form?.watch("prefix") || "B000000"}
                                            </div>
                                        </div>

                                        {/* Price Display */}
                                        <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-lg px-4 py-3 shadow-sm min-w-[120px] min-h-[70px] flex flex-col justify-center">
                                            <div className="text-xs font-medium opacity-90">Total Amount</div>
                                            <div className="text-lg font-bold">
                                                {currencySign}{(form?.watch("totalPrice") || 0).toFixed(2)}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Status Section - Stacked Vertically */}
                                    <div className="flex flex-col gap-2 items-end">
                                        {/* Status Badge */}
                                        <div
                                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${form?.watch("bookingStatus") === "Confirmed"
                                                ? "bg-green-100 text-green-800 border border-green-300"
                                                : form?.watch("bookingStatus") === "Provisional"
                                                    ? "bg-orange-100 text-orange-800 border border-orange-300"
                                                    : form?.watch("bookingStatus") === "Cancelled"
                                                        ? "bg-red-100 text-red-800 border border-red-300"
                                                        : "bg-blue-100 text-blue-800 border border-blue-300"
                                                }`}
                                        >
                                            {(form?.watch("bookingStatus") || "NEW").toUpperCase()}
                                        </div>

                                        {/* Status Message */}
                                        <div className={`text-xs font-medium px-2.5 py-1 rounded-md ${form.watch("bookingStatus") === "Cancelled"
                                            ? "bg-red-50 text-red-600"
                                            : form.watch("bookingStatus") === "Confirmed"
                                                ? "bg-green-50 text-green-600"
                                                : form.watch("bookingStatus") === "Provisional"
                                                    ? "bg-orange-50 text-orange-600"
                                                    : "bg-blue-50 text-blue-600"
                                            }`}>
                                            {form.watch("bookingStatus") === "Cancelled" && "Cancelled"}
                                            {form.watch("bookingStatus") === "Confirmed" && "Ready for service"}
                                            {form.watch("bookingStatus") === "Provisional" && "Awaiting confirmation"}
                                            {form.watch("bookingStatus") === "New" && "New booking request"}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Invoice/Payment Info Card - ENHANCED Multi-Invoice View */}
                            <div className="bg-white rounded-xl p-3 shadow-sm hover:shadow-md transition-all duration-200 flex-1 min-h-[120px]">
                                <div className="flex items-center justify-between h-full">
                                    {/* Enhanced Invoice Display - Show ALL invoices for this booking */}
                                    {invoiceDataLoaded ? (
                                        <>
                                            {(() => {
                                                // Get ALL invoices related to this booking (not just one)
                                                const bookingId = form?.watch("id");
                                                const relatedInvoices = jobInvoices?.filter(
                                                    (invoice: any) => {
                                                        const isActiveInvoice = invoice.status?.toLowerCase() !== "voided";
                                                        return isActiveInvoice;
                                                    }
                                                ) || [];

                                                const totalInvoiceAmount = relatedInvoices.reduce((sum: number, invoice: any) => {
                                                    return sum + ((invoice.totalAmount || 0) / 100);
                                                }, 0);

                                                const totalPaidAmount = relatedInvoices.reduce((sum: number, invoice: any) => {
                                                    return sum + ((invoice.paidAmount || 0) / 100);
                                                }, 0);

                                                if (relatedInvoices.length === 0) {
                                                    // No invoices - show create option
                                                    return (
                                                        <>
                                                            <div className="flex items-center gap-3">
                                                                <div className="bg-gradient-to-br from-gray-400 to-gray-500 text-white p-2 rounded-xl shadow-sm">
                                                                    <FileTextIcon className="h-5 w-5" />
                                                                </div>
                                                                <div>
                                                                    <h3 className="text-base font-bold text-gray-900">Payment</h3>
                                                                    <p className="text-sm text-gray-600">No Invoice</p>
                                                                    <p className="text-xs text-gray-500">Ready to create invoice</p>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col items-end gap-2">
                                                                <div className="text-right">
                                                                    <div className="text-sm font-medium text-blue-600">
                                                                        Amount: {currencySign}{currentTotalPrice.toFixed(2)}
                                                                    </div>
                                                                </div>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={handleCreateInvoice}
                                                                    className="text-blue-600 border-blue-200 hover:bg-blue-50"
                                                                    disabled={form.watch("bookingStatus") === "New"}
                                                                >
                                                                    Create Invoice
                                                                </Button>
                                                            </div>
                                                        </>
                                                    );
                                                }

                                                if (relatedInvoices.length === 1) {
                                                    // Single invoice - existing display
                                                    const invoice = relatedInvoices[0];
                                                    return (
                                                        <>
                                                            <div className="flex items-center gap-3">
                                                                <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white p-2 rounded-xl shadow-sm">
                                                                    <FileTextIcon className="h-5 w-5" />
                                                                </div>
                                                                <div>
                                                                    <div className="flex items-center gap-2">
                                                                        <h3 className="text-base font-bold text-gray-900">Invoice</h3>
                                                                        {invoice.invoiceNumber && (
                                                                            <span className="text-xs text-purple-600 font-mono bg-purple-100 px-2 py-0.5 rounded-lg">
                                                                                #{invoice.invoiceNumber}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-center gap-2 mt-1">
                                                                        <InvoiceStatusBadge
                                                                            status={invoice.status || "Unknown"}
                                                                            paidAmount={(invoice.paidAmount || 0) / 100}
                                                                            totalAmount={(invoice.totalAmount || 0) / 100}
                                                                            currencySign={currencySign}
                                                                            showAmounts={false}
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col items-end gap-2">
                                                                <div className="text-right">
                                                                    <div className="text-sm font-medium text-gray-900">
                                                                        Due: {currencySign}{((invoice.dueAmount || 0) / 100).toFixed(2)}
                                                                    </div>
                                                                    <div className="text-xs text-gray-500">
                                                                        of {currencySign}{((invoice.totalAmount || 0) / 100).toFixed(2)}
                                                                    </div>
                                                                </div>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={handleViewInvoice}
                                                                    disabled={syncStatus && !syncStatus.inSync && syncStatus.activeInvoiceCount > 0}
                                                                    className="text-purple-600 border-purple-200 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                                                >
                                                                    View & Manage
                                                                </Button>
                                                            </div>
                                                        </>
                                                    );
                                                }

                                                // Multiple invoices - enhanced display
                                                return (
                                                    <>
                                                        <div className="flex items-center gap-3">
                                                            <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white p-2 rounded-xl shadow-sm">
                                                                <FileTextIcon className="h-5 w-5" />
                                                            </div>
                                                            <div>
                                                                <div className="flex items-center gap-2">
                                                                    <h3 className="text-base font-bold text-gray-900">Invoices</h3>
                                                                    <span className="text-xs text-purple-600 font-mono bg-purple-100 px-2 py-0.5 rounded-lg">
                                                                        {relatedInvoices.length} invoices
                                                                    </span>
                                                                </div>
                                                                <div className="flex items-center gap-2 mt-1">
                                                                    <span className="text-xs text-gray-600">
                                                                        Total: {currencySign}{totalInvoiceAmount.toFixed(2)}
                                                                    </span>
                                                                    {totalPaidAmount > 0 && (
                                                                        <span className="text-xs text-green-600">
                                                                            • Paid: {currencySign}{totalPaidAmount.toFixed(2)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="flex flex-wrap gap-1 mt-1">
                                                                    {relatedInvoices.slice(0, 3).map((invoice: any, index: number) => (
                                                                        <span key={invoice.id} className="text-xs text-purple-600 bg-purple-50 px-1 py-0.5 rounded">
                                                                            #{invoice.invoiceNumber || `INV-${String(invoice.id).padStart(4, '0')}`}
                                                                        </span>
                                                                    ))}
                                                                    {relatedInvoices.length > 3 && (
                                                                        <span className="text-xs text-gray-500 bg-gray-50 px-1 py-0.5 rounded">
                                                                            +{relatedInvoices.length - 3} more
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="flex flex-col items-end gap-2">
                                                            <div className="text-right">
                                                                <div className="text-sm font-medium text-gray-900">
                                                                    Outstanding: {currencySign}{(totalInvoiceAmount - totalPaidAmount).toFixed(2)}
                                                                </div>
                                                                <div className="text-xs text-gray-500">
                                                                    Booking: {currencySign}{currentTotalPrice.toFixed(2)}
                                                                </div>
                                                            </div>
                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button
                                                                        variant="outline"
                                                                        size="sm"
                                                                        disabled={syncStatus && !syncStatus.inSync && syncStatus.activeInvoiceCount > 0}
                                                                        className="text-purple-600 border-purple-200 hover:bg-purple-50 disabled:opacity-50 disabled:cursor-not-allowed"
                                                                    >
                                                                        View All ({relatedInvoices.length})
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent align="end" className="w-56">
                                                                    {relatedInvoices.map((invoice: any) => (
                                                                        <DropdownMenuItem
                                                                            key={invoice.id}
                                                                            onClick={() => router.push(`/tms/finance/invoices/${invoice.id}`)}
                                                                            className="flex items-center justify-between"
                                                                        >
                                                                            <div className="flex flex-col">
                                                                                <span className="font-medium">
                                                                                    {invoice.invoiceNumber || `INV-${String(invoice.id).padStart(4, '0')}`}
                                                                                </span>
                                                                                <span className="text-xs text-gray-500">
                                                                                    {currencySign}{((invoice.totalAmount || 0) / 100).toFixed(2)} • {invoice.status}
                                                                                </span>
                                                                            </div>
                                                                        </DropdownMenuItem>
                                                                    ))}
                                                                    <DropdownMenuItem
                                                                        onClick={() => router.push(`/tms/finance/invoices?jobId=${bookingId}`)}
                                                                        className="border-t"
                                                                    >
                                                                        <span className="font-medium text-purple-600">View All in Finance →</span>
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </div>
                                                    </>
                                                );
                                            })()}
                                        </>
                                    ) : (
                                        // Loading state
                                        <div className="flex items-center gap-3 w-full">
                                            <Skeleton className="w-10 h-10 rounded-xl" />
                                            <div className="space-y-2 flex-1">
                                                <Skeleton className="h-4 w-24" />
                                                <Skeleton className="h-3 w-16" />
                                            </div>
                                            <Skeleton className="h-8 w-20" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Enhanced Price Change Alert - Only show when action is ACTUALLY needed */}
                    {syncStatus && !syncStatus.inSync && syncStatus.activeInvoiceCount > 0 &&
                        Math.abs(currentTotalPrice - (syncStatus?.invoiceTotal || 0)) > 0.01 && (
                            <div className="mt-4">
                                <Alert className="border-amber-200 bg-amber-50">
                                    <AlertDescription className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className="flex items-center gap-2">
                                                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                                                </svg>
                                                <span className="font-medium text-amber-800">
                                                    {(() => {
                                                        const isOverpayment = currentTotalPrice < (syncStatus?.invoiceTotal || 0);
                                                        if (syncStatus?.hasBeenSent) {
                                                            return isOverpayment
                                                                ? "Invoice overpayment detected - Credit note needed"
                                                                : "Invoice sent - Additional invoice needed";
                                                        } else {
                                                            return "Total price changed - Invoice update required";
                                                        }
                                                    })()}
                                                </span>
                                            </div>
                                            <div className="text-sm text-amber-700">
                                                Booking: {currencySign}{currentTotalPrice.toFixed(2)} →
                                                Invoiced: {currencySign}{(syncStatus?.invoiceTotal || 0).toFixed(2)}
                                                <span className="ml-2 font-medium">
                                                    (Difference: {currencySign}{Math.abs(currentTotalPrice - (syncStatus?.invoiceTotal || 0)).toFixed(2)})
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex gap-2 mt-3">
                                            {syncStatus?.canVoidAndRecreate ? (
                                                // Invoice not sent AND not paid - Safe to void and recreate
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={handleVoidAndRecreateInvoice}
                                                    disabled={voidAndRecreateInvoiceMutation.isPending}
                                                    className="border-amber-300 text-amber-700 hover:bg-amber-100"
                                                >
                                                    {voidAndRecreateInvoiceMutation.isPending ? "Processing..." : "Void & Recreate"}
                                                </Button>
                                            ) : syncStatus?.requiresAdditionalInvoice ? (
                                                // Invoice sent OR paid - Must create additional invoice
                                                (() => {
                                                    const isOverpayment = currentTotalPrice < (syncStatus?.invoiceTotal || 0);

                                                    return isOverpayment ? (
                                                        // Overpayment - Show refund info instead of additional invoice
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            disabled
                                                            className="border-red-300 text-red-700 bg-red-50 cursor-not-allowed"
                                                        >
                                                            Refund Required: {currencySign}{Math.abs(currentTotalPrice - (syncStatus?.invoiceTotal || 0)).toFixed(2)}
                                                        </Button>
                                                    ) : (
                                                        // Underpayment - Create additional invoice
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={handleCreateAdditionalInvoice}
                                                            disabled={createAdditionalInvoiceMutation.isPending}
                                                            className="border-blue-300 text-blue-700 hover:bg-blue-50"
                                                        >
                                                            {createAdditionalInvoiceMutation.isPending ? "Processing..." : "Create Additional Invoice"}
                                                        </Button>
                                                    );
                                                })()
                                            ) : null}
                                        </div>
                                    </AlertDescription>
                                </Alert>
                            </div>
                        )}
                </div>

                <Form {...form}>
                    {form.watch("bookingStatus") === "New" && (
                        <NewBookingBar
                            form={form}
                            onDecline={() => setDeclineDialogOpen(true)}
                            isUpdatingStatus={isUpdatingStatus}
                        />
                    )}

                    <section className="mt-6">
                        <TabsContent value="customer" className="mt-0">
                            <section className="relative mx-4 lg:grid lg:grid-cols-2 lg:gap-6">
                                <CustomerSection
                                    form={form}
                                    customers={customers}
                                    isLoadingCustomer={customersQuery.isLoading}
                                    onAddNewCustomer={(email) => {
                                        setPrefilledEmail(email);
                                        setEditingCustomer(null);
                                        setFormOpen(true);
                                    }}
                                    sources={sources}
                                    isLoadingSources={isLoadingSources}
                                    error={customersQuery.error}
                                    refetchCustomers={customersQuery.refetch}
                                />
                                <CustomerDetailsCard
                                    customerId={form.watch("customerId")}
                                    onEditCustomer={(customer) => {
                                        setEditingCustomer(customer);
                                        setFormOpen(true);
                                    }}
                                />
                            </section>
                        </TabsContent>

                        <TabsContent value="job-info" className="mt-0">
                            <section className="mx-4 mb-40">
                                <JobSection form={form} onRecalculateJobTotal={recalculateJobTotalPrice} />
                            </section>
                        </TabsContent>
                    </section>
                </Form>

                {form.watch("bookingStatus") !== "Cancelled" && (
                    <UnsavedChangesFloatingBar
                        hasChanges={hasChanges}
                        loadingForSave={updateJobMutation.isPending}
                        loadingForSend={isUpdatingStatus}
                        onSave={handleSave}
                        onSaveAndSend={handleSaveAndSend}
                        onReset={handleReset}
                        shouldShake={shouldShake}
                        hasInvoiceSyncIssue={syncStatus && !syncStatus.inSync && syncStatus.activeInvoiceCount > 0}
                        syncIssueMessage="Invoice update required"
                    />
                )}
                <DefaultFloatingBar
                    show={!hasChanges && form.watch("bookingStatus") !== "Cancelled"}
                    loading={updateJobMutation.isPending}
                    onSaveAndSend={handleSaveAndSend}
                    onCancel={handleCancel}
                />
            </Tabs>

            <CustomerFormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                businesses={businesses}
                loading={editingCustomer ? editCustomerMutation.isPending : addMutation.isPending}
                loadingBusinesses={businessesQuery.isLoading}
                onSubmit={editingCustomer ? handleEditCustomer : handleCreateCustomer}
                customer={editingCustomer}
            />

            <DeclineReasonDialog
                open={declineDialogOpen}
                onOpenChange={setDeclineDialogOpen}
                type="bookings"
                onConfirm={handleDeclineWithReason}
                loading={isUpdatingStatus}
            />

            {/* Grouped Invoice Warning Dialog */}
            <AlertDialog open={showGroupedInvoiceWarning} onOpenChange={setShowGroupedInvoiceWarning}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5 text-amber-600" />
                            Grouped Invoice Customer
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            This customer is currently marked for grouped invoicing. Creating an individual invoice may not be necessary as their bookings are typically billed together in a single monthly invoice.
                            <br /><br />
                            Are you sure you want to create an individual invoice for this booking?
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleCreateInvoiceAnyway}>
                            Yes, Create Invoice
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </main >
    );
}