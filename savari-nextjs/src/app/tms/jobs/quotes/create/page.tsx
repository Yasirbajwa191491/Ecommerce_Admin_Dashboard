"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { CustomerDetailsCard } from "~/components/features/jobs/shared/CustomerDetailsCard";
import CustomerFormDialog from "~/components/features/jobs/shared/CustomerFormDialog";
import { CustomerSection } from "~/components/features/jobs/shared/CustomerSection";
import JobSection from "~/components/features/jobs/shared/JobSection";
import { UnsavedChangesBar } from "~/components/features/settings/operator/UnsavedChangesBar";
import { Form } from "~/components/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useAddCustomer, useAddJob, useCustomers, useSources } from "~/hooks";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useBusinesses } from "~/hooks/queries/use-businesses";
import { useNavigationBlock } from "~/hooks/use-navigation-block";
import type { CreateCustomerData } from "~/lib/validations/customer";
import { createJobSchema, createQuoteDefaultValue } from "~/lib/validations/jobs";
import type { BusinessQueryParams } from "~/server/business";

// Utility function to get prioritized error messages for tab switching validation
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


export default function CreateQuotePage() {
    const router = useRouter();
    const currencySign = useOperatorCurrencySign();
    const form = useForm<z.infer<typeof createJobSchema>>({
        resolver: zodResolver(createJobSchema),
        defaultValues: createQuoteDefaultValue,
    });

    // Automatically calculate and set jobDate when journey arrival dates change
    const watchedJourneys = form.watch("journeys");

    useEffect(() => {
        const earliestDate = calculateEarliestJobDate(watchedJourneys);
        const currentJobDate = form.getValues("jobDate");

        // Only update if the calculated date is different from current
        if (earliestDate && (!currentJobDate || earliestDate.getTime() !== currentJobDate.getTime())) {
            form.setValue("jobDate", earliestDate, { shouldDirty: true });
        }
    }, [watchedJourneys]); // Removed 'form' dependency to prevent infinite loops

    const [activeTab, setActiveTab] = useState("customer");
    const [formOpen, setFormOpen] = useState(false);
    const [shouldShake, setShouldShake] = useState(false);
    const [jobId, setJobId] = useState<string | null>(null);
    const [prefilledEmail, setPrefilledEmail] = useState<string | undefined>(undefined);
    const isTabChanging = useRef(false);

    const [queryParams, setQueryParams] = useState<Partial<BusinessQueryParams>>({
        status: true,
        page: 1,
        limit: 10,
    });

    const stableQueryParams = useMemo(() => ({
        ...queryParams,
        status: true,
    }), [queryParams]);

    const customersQuery = useCustomers({
        status: true,
        limit: 50,
        page: 1
    });

    const customers = customersQuery.data?.data || [];
    const error = customersQuery.error;

    const businessesQuery = useBusinesses(stableQueryParams);
    const businesses = businessesQuery.data?.data || [];
    const { data: sources = [], isLoading: isLoadingSources } = useSources();
    const addMutation = useAddCustomer();
    const addJobMutation = useAddJob();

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

    const handleReset = useCallback(() => {
        form.reset(createQuoteDefaultValue);
    }, [form]);



    const handleSave = useCallback(async () => {
        try {
            console.log("inside handle save")
            // First, ensure jobDate is calculated and set before validation
            const currentJourneys = form.getValues("journeys");
            const earliestDate = calculateEarliestJobDate(currentJourneys);

            if (earliestDate) {
                form.setValue("jobDate", earliestDate, { shouldDirty: true });
                // Trigger validation for jobDate specifically to ensure it's updated
                await form.trigger("jobDate");
            }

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

            // Get the final form data (jobDate should already be set by useEffect)
            const formData = form.getValues();
            const jobData = {
                ...formData
            };

            const result = await addJobMutation.mutateAsync(jobData);
            // If we get here, the mutation was successful (errors are thrown)
            setJobId(result.job.id);
            handleReset(); // reset the form
            toast.success("Job created successfully");

            allowNavigation(() => {
                router.push(`/tms/jobs/quotes/${result.job.id}`);
            });
        } catch (error) {
            // Display the specific error message from the backend
            const errorMessage = error instanceof Error ? error.message : "Failed to create job";
            toast.error(errorMessage);
        }
    }, [addJobMutation, form, handleReset, router, allowNavigation]);

    const handleTabChange = useCallback(async (tab: string) => {
        // Prevent double execution using ref
        if (isTabChanging.current) {
            return;
        }

        // Prevent double execution by checking if we're already on this tab
        if (activeTab === tab) {
            return;
        }

        isTabChanging.current = true;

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
        } finally {
            // Reset the flag after a short delay to allow for any async operations
            setTimeout(() => {
                isTabChanging.current = false;
            }, 100);
        }
    }, [form, activeTab]);

    // const handleCreateCustomer = useCallback(async (values: CreateCustomerData) => {
    //     try {
    //         const newCustomer = await addMutation.mutateAsync(values);
    //         setFormOpen(false);

    //         const newCustomerId = newCustomer.customer?.id || ''

    //         if (newCustomerId) {
    //             form.setValue("customerId", newCustomerId, { shouldDirty: true });
    //             return newCustomerId;
    //         }
    //     } catch (error) {
    //         throw error;
    //     }
    // }, [addMutation, form]);

    const handleCreateCustomer = useCallback(async (values: CreateCustomerData) => {
        try {
            const newCustomer = await addMutation.mutateAsync(values);

            const newCustomerId = newCustomer.customer?.id;
            if (!newCustomerId) {
                throw new Error("Customer created but no ID returned");
            }

            form.setValue("customerId", newCustomerId, { shouldDirty: true });
            setFormOpen(false);
            return newCustomerId;
        } catch (error) {
            throw error;
        }
    }, [addMutation, form]);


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
                    </div>

                    {/* Compact Header Row */}
                    <div className="flex items-center justify-between bg-background/50 border border-border/30 rounded-lg p-3 shadow-sm">
                        <div className="flex items-center gap-4">
                            {/* Reference and Status */}
                            <div className="flex items-center bg-background border border-border/30 rounded-lg shadow-sm overflow-hidden">
                                <div className="px-3 py-1.5 bg-gray-50">
                                    <span className="text-base font-bold text-gray-700">
                                        Quote
                                    </span>
                                </div>
                                <div className="px-3 py-1.5 text-white text-xs font-bold tracking-wide self-stretch flex items-center bg-green-500">
                                    NEW
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            {/* Compact Price Display */}
                            <div className="flex items-center bg-primary text-primary-foreground rounded-lg px-3 py-1.5 shadow-sm">
                                <span className="text-lg font-bold">{currencySign}{form?.watch("totalPrice") || 0}</span>
                                <span className="text-xs ml-1 opacity-90">Total</span>
                            </div>
                        </div>
                    </div>
                </div>

                <Form {...form}>

                    <section className="mt-6">
                        <TabsContent value="customer" className="mt-0">
                            <section className="mx-4  mb-6 rounded-xl  lg:grid lg:grid-cols-2 lg:gap-6 relative">
                                {/* Customer Section ---- added a new comment for better develop experience */}
                                {/* this is new comment for better develop experience */}
                                {/* backend implementation example for graphite use of stack/stacking */}
                                {/* Tested and fixed the analytics issue  */}
                                <CustomerSection
                                    form={form}
                                    onAddNewCustomer={(email) => {
                                        setPrefilledEmail(email);
                                        setFormOpen(true);
                                    }}
                                    sources={sources}
                                    isLoadingSources={isLoadingSources}
                                    customers={customers}
                                    isLoadingCustomer={customersQuery.isLoading}
                                    error={error}
                                    refetchCustomers={() => customersQuery.refetch()}
                                    newlyCreatedCustomerId={addMutation.data?.customer?.id}
                                />
                                <CustomerDetailsCard customerId={form.watch("customerId")} />
                            </section>
                        </TabsContent>

                        <TabsContent value="job-info" className="mt-0">
                            <section className="mx-4  mb-40 rounded-xl  bg-card/50 ">
                                <JobSection form={form} />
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
                loading={addMutation.isPending}
                loadingBusinesses={businessesQuery.isLoading}
                onSubmit={handleCreateCustomer}
                prefilledEmail={prefilledEmail}
            />

            <UnsavedChangesBar
                hasChanges={hasChanges}
                loading={addMutation.isPending || addJobMutation.isPending}
                onSave={handleSave}
                onReset={handleReset}
                shouldShake={shouldShake}
            />
        </main>
    );
}