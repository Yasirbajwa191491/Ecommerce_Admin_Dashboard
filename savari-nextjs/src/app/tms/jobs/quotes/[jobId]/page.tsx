"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CustomerDetailsCard } from "~/components/features/jobs/shared/CustomerDetailsCard";
import CustomerFormDialog from "~/components/features/jobs/shared/CustomerFormDialog";
import { CustomerSection } from "~/components/features/jobs/shared/CustomerSection";
import DeclineReasonDialog from "~/components/features/jobs/shared/DeclineReasonDialog";
import DefaultFloatingBar from "~/components/features/jobs/shared/DefaultFloatingBar";
import { DownloadPDFDialog } from "~/components/features/jobs/shared/DownloadPDFDialog";
import { JobPresence } from "~/components/features/jobs/shared/JobPresence";
import JobSection from "~/components/features/jobs/shared/JobSection";
import { LiveCommentsSidebar } from "~/components/features/jobs/shared/LiveComments";
import UnsavedChangesFloatingBar from "~/components/features/jobs/shared/UnsavedChangesFloatingBar";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Form } from "~/components/ui/form";
import { Skeleton } from "~/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { createNewAddress } from "~/constants/jobs";
import { useAddCustomer, useSources } from "~/hooks";
import { useBusinesses } from "~/hooks/queries/use-businesses";
import { useCustomers, useEditCustomer } from "~/hooks/queries/use-customers";
import { useConvertQuoteToBooking, useJob, useUpdateJob, useUpdateJobStatus } from "~/hooks/queries/use-jobs";
import { useNavigationBlock } from "~/hooks/use-navigation-block";
import { useFeatureFlags } from "~/hooks/useFeatureFlags";
import { usePuppeteerPDF } from "~/hooks/usePuppeteerPDF";
import { fromCents } from "~/lib/utils/financial";
import type { CreateCustomerData } from "~/lib/validations/customer";
import { createJobSchema, createQuoteDefaultValue, type TransformedJob } from "~/lib/validations/jobs";
import type { BusinessQueryParams } from "~/server/business";
import { updateJobDeclineReason } from "~/server/jobs";
import type { BookingStatus, Customer } from "~/types";

// Utility function to convert TransformedJob to form data
function transformJobToFormData(job: TransformedJob): z.infer<typeof createJobSchema> {
    const transformAddress = (addr: any) => {
        if (!addr) return null;
        return {
            ...addr,
            arrivalDate: addr.arrivalDate,
            departureDate: addr.departureDate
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
        journeys: job.journeys.map(journey => ({
            id: journey.id,
            return: journey.return,
            distance: journey.distance,
            time: journey.time,
            name: journey.name,
            totalPrice: journey.totalPrice || 0,
            flightNumber: journey.flightNumber,
            isFlightEnabled: journey.isFlightEnabled,
            collection: transformAddress(journey.collection) || createNewAddress({ feedName: "Collection" }),
            destination: transformAddress(journey.destination) || createNewAddress({ feedName: "Destination" }),
            stops: journey.stops?.map(transformAddress).filter(Boolean) || [],
            returnCollection: transformAddress(journey.returnCollection) || undefined,
            returnDestination: transformAddress(journey.returnDestination) || undefined,
            returnStops: journey.returnStops?.map(transformAddress).filter(Boolean) || [],
            movements: journey.movements?.map(movement => ({
                ...movement,
                totalVatPrice: fromCents(movement.totalVatPrice),
            })) || [],
        }))
    };
}

// Utility function to calculate earliest job date from journeys
function calculateEarliestJobDate(journeys: any[]): Date | null {
    if (!journeys || journeys.length === 0) return null;

    let earliestDate: Date | null = null;

    journeys.forEach((journey: any, index: number) => {
        const arrivalDateValue = journey.collection?.arrivalDate;

        if (arrivalDateValue != null && arrivalDateValue !== '') {
            // Handle both Date objects and string representations
            const arrivalDate = arrivalDateValue instanceof Date
                ? arrivalDateValue
                : new Date(arrivalDateValue);

            // Validate that the date is actually valid
            if (!isNaN(arrivalDate.getTime())) {
                if (!earliestDate || arrivalDate < earliestDate) {
                    earliestDate = arrivalDate;
                }
            } else {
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

    const searchParams = useSearchParams();
    const email = searchParams.get('email');

    const { mutateAsync: updateJobStatus, isPending: isUpdatingStatus } = useUpdateJobStatus();
    const convertToBookingMutation = useConvertQuoteToBooking();
    const { isDeveloperMode } = useFeatureFlags();

    const { data: job, isLoading, error } = useJob(jobId);


    // Show loading skeleton immediately while job data loads
    if (isLoading || !job) {
        return (
            <div className="container mx-auto p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <Skeleton className="h-8 w-48" />
                    <div className="flex gap-2">
                        <Skeleton className="h-10 w-24" />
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
                        Error loading quote: {error.message}
                    </AlertDescription>
                </Alert>
            </div>
        );
    }

    return <EditQuoteContent job={job} jobId={jobId} email={email} />;
}

// Separate component for the actual content after job data loads
function EditQuoteContent({ job, jobId, email }: { job: TransformedJob; jobId: number; email: string | null }) {
    const router = useRouter();
    const { mutateAsync: updateJobStatus, isPending: isUpdatingStatus } = useUpdateJobStatus();
    const convertToBookingMutation = useConvertQuoteToBooking();
    const { isDeveloperMode } = useFeatureFlags();

    const form = useForm<z.infer<typeof createJobSchema>>({
        resolver: zodResolver(createJobSchema),
        defaultValues: createQuoteDefaultValue,
    });

    const [activeTab, setActiveTab] = useState("customer");

    const [formOpen, setFormOpen] = useState(false);
    const [prefilledEmail, setPrefilledEmail] = useState<string | undefined>(undefined);
    const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

    const [shouldShake, setShouldShake] = useState(false);
    const [isDataLoaded, setIsDataLoaded] = useState(false);
    const [lastSavedFormData, setLastSavedFormData] = useState<z.infer<typeof createJobSchema> | null>(null);
    const [declineDialogOpen, setDeclineDialogOpen] = useState(false);
    const [isConverting, setIsConverting] = useState(false);
    const [showDownloadDialog, setShowDownloadDialog] = useState(false);

    // PDF generation hook for quote downloads
    const { downloadPDF, state: pdfState } = usePuppeteerPDF({
        type: 'quote',
        id: jobId,
        autoGenerate: false,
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

    const stableQueryParams = useMemo(() => ({
        ...queryParams,
        status: true,
    }), [queryParams]);

    const stableCustomerQueryParams = useMemo(() => customerQueryParams, [customerQueryParams]);

    const businessesQuery = useBusinesses(stableQueryParams);
    const businesses = businessesQuery.data?.data || [];
    const { data: sources = [], isLoading: isLoadingSources } = useSources();
    const customersQuery = useCustomers(stableCustomerQueryParams);
    const customers = customersQuery.data?.data || [];
    const addMutation = useAddCustomer();
    const editCustomerMutation = useEditCustomer();
    const updateJobMutation = useUpdateJob();

    // Track form changes for UnsavedChangesBar
    const hasChanges = form.formState.isDirty;

    // Navigation blocking
    const { allowNavigation } = useNavigationBlock({
        hasUnsavedChanges: hasChanges,
        onNavigationAttempt: () => {
            setShouldShake(true);
            setTimeout(() => setShouldShake(false), 500);
        },
        confirmMessage: "You have unsaved quote changes. Are you sure you want to leave without saving?"
    });



    // Load job data into form when data is available
    useEffect(() => {
        if (job && !isDataLoaded) {
            const formData = transformJobToFormData(job);
            form.reset(formData);
            setLastSavedFormData(formData);
            setIsDataLoaded(true);
        }
    }, [job, isDataLoaded]);

    // Automatically calculate and set jobDate when journey arrival dates change
    const watchedJourneys = form.watch("journeys");

    useEffect(() => {
        if (email === 'sent') {
            form.setValue("quoteStatus", "Open");
        }
    }, [email]);

    useEffect(() => {
        // Only run this effect after the initial data is loaded to avoid overriding loaded data
        if (!isDataLoaded) return;

        const earliestDate = calculateEarliestJobDate(watchedJourneys);
        const currentJobDate = form.getValues("jobDate");

        // Only update if the calculated date is different from current
        if (earliestDate && (!currentJobDate || earliestDate.getTime() !== currentJobDate.getTime())) {
            form.setValue("jobDate", earliestDate, { shouldDirty: true });
        }
    }, [watchedJourneys, isDataLoaded]);

    // Redirect to booking details page if job type is "Booking"
    useEffect(() => {
        if (job && job.type === "Booking") {
            toast.info("Redirecting to booking details page...");
            router.replace(`/tms/jobs/bookings/${jobId}`);
        }
    }, [job, jobId, router]);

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
            if (!hasChanges) {
                return;
            }

            // First, fix any empty journey names before validation
            const currentJourneys = form.getValues("journeys");

            // Fix empty journey names
            const fixedJourneys = currentJourneys.map((journey: any, index: number) => {
                if (!journey.name || journey.name.trim() === '') {
                    // Filter out journeys with "return" or "duplicated" in their names to get the next original journey number
                    const originalJourneys = currentJourneys.filter((j: any, i: number) => {
                        const name = j.name?.toLowerCase() || "";
                        return !name.includes("return") && !name.includes("duplicated") && i <= index;
                    });
                    const journeyNumber = originalJourneys.length;
                    return {
                        ...journey,
                        name: `Journey ${journeyNumber || 1}`
                    };
                }
                return journey;
            });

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

            // Handle validation errors - throw error to prevent save
            if (!valid) {
                const errors = form.formState.errors;
                const firstErrorMessage = getFirstErrorMessage(errors);

                if (firstErrorMessage) {
                    throw new Error(firstErrorMessage);
                } else {
                    throw new Error("Please fill in all required fields");
                }
            }

            // Update the job using the mutation
            const result = await updateJobMutation.mutateAsync({ jobId, data: formData });

            // If we get here, the mutation was successful
            // Reset the form to mark it as clean (not dirty) and update the last saved state
            setLastSavedFormData(formData);
            form.reset(formData);
            toast.success("Job saved successfully");

        } catch (error) {
            // Display the specific error message from the backend
            const errorMessage = error instanceof Error ? error.message : "Failed to update quote";
            toast.error(errorMessage);
            // Re-throw the error so calling functions know the save failed
            throw error;
        }
    }, [form, jobId, updateJobMutation, hasChanges]);

    async function handleSaveAndSend() {
        try {
            // First save the job with full validation
            await handleSave();

            // Only proceed to email page if save was successful
            router.push(`/tms/email?type=quote&id=${form.getValues("id")}`);
        } catch (error) {
            // Error handling is already done in handleSave (toast shown)
            // Just prevent navigation to email page when validation fails
            console.log('Save failed, not proceeding to email page:', error);
        }
    }

    async function handleCancel() {
        setDeclineDialogOpen(true);
    }

    async function handleDeclineWithReason(reason: string) {
        try {
            // First, update the job status to Declined
            await updateJobStatus({ jobId: form.getValues("id") as number, quoteStatus: "Declined" });

            // Then, update the decline reason
            const declineResult = await updateJobDeclineReason(form.getValues("id") as number, "quote", reason);

            // Check if decline reason update failed
            if (!declineResult.success) {
                // If decline reason update failed, revert the status change
                try {
                    await updateJobStatus({ jobId: form.getValues("id") as number, quoteStatus: form.getValues("quoteStatus") as "New" | "Open" | "Declined" });
                    toast.error(`Failed to update decline reason: ${declineResult.error}. Status reverted.`);
                } catch (revertError) {
                    // If revert also fails, show critical error
                    toast.error(`Critical error: Failed to update decline reason and couldn't revert status. Please contact support.`);
                }
                return;
            }

            // Only update UI state if both operations succeeded
            form.setValue("quoteDeclineReason", reason);
            form.setValue("quoteStatus", "Declined");
            setDeclineDialogOpen(false);
            toast.success("Quote declined successfully");

        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Failed to decline the quote";
            toast.error(errorMessage);
        }
    }

    const handleConvertToBooking = useCallback(async () => {
        if (!job) return;

        setIsConverting(true);
        try {
            // Let server determine the correct booking status based on customer business settings
            // Server will auto-confirm credit + group invoice customers, others start as Provisional
            let bookingStatus: BookingStatus = "Provisional"; // Server will override this for credit + group customers
            let statusMessage = "Quote converted successfully!";

            // First save the job - if this fails, we won't proceed to conversion
            try {
                await handleSave();
            } catch (saveError) {
                // If save fails, don't proceed to conversion and show save error
                throw saveError;
            }

            // Only if save succeeds, convert to booking
            try {
                await convertToBookingMutation.mutateAsync({
                    jobId: job.id,
                    bookingStatus: bookingStatus
                });

                toast.success(statusMessage);
                router.push(`/tms/jobs/bookings/${job.id}`);
            } catch (conversionError) {
                // If conversion fails, show conversion-specific error
                toast.error("Failed to convert quote to booking");
                throw conversionError;
            }
        } catch (error) {
            // This will catch save errors and show them with their original message
            // Conversion errors are already handled above
        } finally {
            setIsConverting(false);
        }
    }, [convertToBookingMutation, job, router, customers, businesses, handleSave]);


    const handleTabChange = useCallback(async (tab: string) => {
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
    }, [form, activeTab]);

    const handleCreateCustomer = useCallback(async (values: CreateCustomerData) => {
        try {
            await addMutation.mutateAsync(values);
            await customersQuery.refetch();
            toast.success("Customer created successfully");
            setFormOpen(false);
        } catch (error) {
            toast.error("Failed to create customer");
            throw error; // Re-throw to prevent dialog from closing
        }
    }, [addMutation, customersQuery]);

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
            } catch (error) {
                throw error;
            }
        },
        [editingCustomer, editCustomerMutation, customersQuery]
    );

    // Mark as Sent functionality
    const handleMarkAsSent = useCallback(async () => {
        try {
            // First save any pending changes
            if (hasChanges) {
                await handleSave();
            }

            // Update quote status from "New" to "Open"
            await updateJobStatus({
                jobId,
                quoteStatus: "Open"
            });

            toast.success("Quote marked as sent successfully!");

            // Show download confirmation dialog
            setShowDownloadDialog(true);
        } catch (error) {
            console.error("Failed to mark quote as sent:", error);
            toast.error("Failed to mark quote as sent");
        }
    }, [hasChanges, handleSave, updateJobStatus, jobId]);

    const handleDownloadPDF = useCallback(async () => {
        try {
            await downloadPDF(`quote-${job.prefix}${job.id}.pdf`);
            toast.success("PDF downloaded successfully!");
        } catch (error) {
            console.error("Failed to download PDF:", error);
            toast.error("Failed to download PDF");
        } finally {
            setShowDownloadDialog(false);
        }
    }, [downloadPDF, job.prefix, job.id]);

    const handleSkipDownload = useCallback(() => {
        setShowDownloadDialog(false);
    }, []);

    // Add total price recalculation function
    const recalculateJobTotalPrice = useCallback(() => {
        const journeys = form.getValues("journeys") || [];
        const totalJobPrice = journeys.reduce((sum: number, journey: any) => {
            return sum + (parseFloat(journey.totalPrice) || 0);
        }, 0);
        form.setValue("totalPrice", totalJobPrice, { shouldDirty: true });
    }, [form]);

    return (
        <main className="container mx-auto py-4">
            <Tabs
                value={activeTab}
                onValueChange={handleTabChange}
                className="w-full"
            >
                <div className="p-4 bg-gradient-to-r from-background to-muted/20 border-b border-border/50 space-y-4">
                    {/* Top Header Row - Tabs and Actions */}
                    <div className="flex items-center justify-between">
                        <TabsList className="grid grid-cols-2 w-auto h-11 bg-muted/60 p-1 rounded-lg shadow-sm">
                            <TabsTrigger
                                className="cursor-pointer px-6 py-2 text-sm font-medium transition-all duration-200 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                                value="customer"
                            >
                                Customer
                            </TabsTrigger>
                            <TabsTrigger
                                className="cursor-pointer px-6 py-2 text-sm font-medium transition-all duration-200 data-[state=active]:bg-background data-[state=active]:shadow-sm"
                                value="job-info"
                            >
                                Job Info
                            </TabsTrigger>
                        </TabsList>
                        <div className="flex items-center gap-3">
                            <JobPresence jobId={jobId} />
                            <LiveCommentsSidebar jobId={jobId} jobType="quote" className="shadow-sm" />
                        </div>
                    </div>

                    {/* Compact Header Row - Updated to match booking page layout */}
                    <div className="bg-background/50 flex items-center justify-center rounded-lg p-2">
                        <div className="flex items-stretch justify-between w-full gap-6">
                            {/* Left: Quote Info Card */}
                            <div className="bg-white rounded-xl p-3 shadow-sm hover:shadow-md transition-all duration-200 flex-1 min-h-[120px]">
                                <div className="flex items-center justify-between h-full">
                                    {/* Quote Number & Price Group */}
                                    <div className="flex items-center gap-4">
                                        {/* Quote Number */}
                                        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-4 py-3 rounded-lg shadow-sm min-w-[120px] min-h-[70px] flex flex-col justify-center">
                                            <div className="text-xs font-medium opacity-90">Quote #</div>
                                            <div className="text-lg font-bold">
                                                {form?.watch("prefix") || "Q000000"}
                                            </div>
                                        </div>

                                        {/* Price Display */}
                                        <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white rounded-lg px-4 py-3 shadow-sm min-w-[120px] min-h-[70px] flex flex-col justify-center">
                                            <div className="text-xs font-medium opacity-90">Total Amount</div>
                                            <div className="text-lg font-bold">
                                                £{(form?.watch("totalPrice") || 0).toFixed(2)}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Status Section - Stacked Vertically */}
                                    <div className="flex flex-col gap-2 items-end">
                                        {/* Status Badge */}
                                        <div
                                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${form?.watch("quoteStatus") === "Open"
                                                ? "bg-green-100 text-green-800 border border-green-300"
                                                : form?.watch("quoteStatus") === "Declined"
                                                    ? "bg-red-100 text-red-800 border border-red-300"
                                                    : "bg-blue-100 text-blue-800 border border-blue-300"
                                                }`}
                                        >
                                            {(form?.watch("quoteStatus") || "NEW").toUpperCase()}
                                        </div>

                                        {/* Status Message */}
                                        <div className={`text-xs font-medium px-2.5 py-1 rounded-md ${form.watch("quoteStatus") === "Declined"
                                            ? "bg-red-50 text-red-600"
                                            : form.watch("quoteStatus") === "Open"
                                                ? "bg-green-50 text-green-600"
                                                : "bg-blue-50 text-blue-600"
                                            }`}>
                                            {form.watch("quoteStatus") === "Declined" && "Quote declined"}
                                            {form.watch("quoteStatus") === "Open" && "Awaiting response"}
                                            {form.watch("quoteStatus") === "New" && "New quote"}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Right: Action Card */}
                            <div className="bg-white rounded-xl p-3 shadow-sm hover:shadow-md transition-all duration-200 flex-1 min-h-[120px]">
                                <div className="flex items-center justify-between h-full">
                                    {/* Actions Info */}
                                    <div className="flex items-center gap-3">
                                        <div className="bg-gradient-to-br from-purple-500 to-purple-600 text-white p-2 rounded-xl shadow-sm">
                                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                            </svg>
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-base font-bold text-gray-900">Actions</h3>
                                                <span className="text-xs text-purple-600 bg-purple-100 px-2 py-0.5 rounded-lg">
                                                    Quote Management
                                                </span>
                                            </div>
                                            <div className="text-sm text-gray-600 mt-1">
                                                {form?.watch("quoteStatus") === "Declined"
                                                    ? "Quote has been declined"
                                                    : "Ready to convert or send"}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Convert to Booking Button */}
                                    <div className="flex items-center gap-3">
                                        {form?.watch("quoteStatus") !== "Declined" && (
                                            <button
                                                type="button"
                                                onClick={handleConvertToBooking}
                                                disabled={isConverting}
                                                className="flex items-center gap-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-lg px-4 py-2 shadow-md transition-all duration-200 font-medium"
                                            >
                                                {isConverting ? (
                                                    <>
                                                        <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                        </svg>
                                                        Converting...
                                                    </>
                                                ) : (
                                                    <>
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        Convert to Booking
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <Form {...form}>

                    <section className="mt-6">
                        <TabsContent value="customer" className="mt-0">
                            <section className="mx-4  mb-6 rounded-xl  lg:grid lg:grid-cols-2 lg:gap-6 relative">
                                <CustomerSection
                                    form={form}
                                    customers={customers}
                                    isLoadingCustomer={customersQuery.isLoading}
                                    onAddNewCustomer={(email) => {
                                        setEditingCustomer(null);
                                        setPrefilledEmail(email);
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
                                        console.log('customer', customer)
                                        setEditingCustomer(customer);
                                        setFormOpen(true);
                                    }}
                                />
                            </section>
                        </TabsContent>

                        <TabsContent value="job-info" className="mt-0">
                            <section className="mx-4  mb-40 rounded-xl  bg-card/50 ">
                                <JobSection form={form} onRecalculateJobTotal={recalculateJobTotalPrice} />
                            </section>
                        </TabsContent>
                    </section>
                </Form>
            </Tabs>

            <CustomerFormDialog
                open={formOpen}
                onOpenChange={(open) => {
                    setFormOpen(open);
                    if (!open) {
                        // Clear prefilled email when dialog closes
                        setPrefilledEmail(undefined);
                    }
                }}
                businesses={businesses}
                loading={editingCustomer ? editCustomerMutation.isPending : addMutation.isPending}
                loadingBusinesses={businessesQuery.isLoading}
                onSubmit={editingCustomer ? handleEditCustomer : handleCreateCustomer}
                customer={editingCustomer}
            />

            <DeclineReasonDialog
                open={declineDialogOpen}
                onOpenChange={setDeclineDialogOpen}
                type="quotes"
                onConfirm={handleDeclineWithReason}
                loading={isUpdatingStatus}
            />

            {(form.watch("quoteStatus") !== "Declined") && <UnsavedChangesFloatingBar
                hasChanges={hasChanges}
                loadingForSave={updateJobMutation.isPending}
                loadingForSend={isUpdatingStatus}
                onSave={handleSave}
                onSaveAndSend={handleSaveAndSend}
                onReset={handleReset}
                shouldShake={shouldShake}
            />}
            <DefaultFloatingBar
                show={!hasChanges && form.watch("quoteStatus") !== "Declined"}
                loading={updateJobMutation.isPending}
                onSaveAndSend={handleSaveAndSend}
                onCancel={handleCancel}
                onMarkAsSent={handleMarkAsSent}
                showMarkAsSent={form.watch("quoteStatus") === "New"}
            />

            {/* Download PDF Dialog */}
            <DownloadPDFDialog
                isOpen={showDownloadDialog}
                onClose={handleSkipDownload}
                onDownload={handleDownloadPDF}
                isDownloading={pdfState.isGenerating}
                title="Download Quote PDF?"
                description="The quote has been marked as sent. Would you like to download the PDF for your records?"
            />

            {/* Customer Creation Dialog */}
            {/* <CustomerFormDialog
                open={formOpen}
                onOpenChange={(open) => {
                    setFormOpen(open);
                    if (!open) {
                        // Clear prefilled email when dialog closes
                        setPrefilledEmail(undefined);
                    }
                }}
                businesses={businesses}
                loading={addMutation.isPending}
                loadingBusinesses={businessesQuery.isLoading}
                onSubmit={handleCreateCustomer}
                prefilledEmail={prefilledEmail}
            /> */}
        </main>
    );
} 