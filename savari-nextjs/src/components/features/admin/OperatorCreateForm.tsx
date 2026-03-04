"use client";

import { DateTime } from "luxon";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { currencyFlags, currencySymbols } from "~/constants/geo";
import { useOperatorForm, type OperatorFormValues } from "~/hooks/forms/use-operator-form";
import { toUtcIso } from "~/lib/utils/dateTimeTZ";
import { verifyDomainWithResend, type DomainVerificationResult } from "../../../server/domain-verification";
import { createOperator, isOperatorSlugTaken, updateOperator } from "../../../server/operators";
import { Button } from "../../ui/button";
import { CountryCombobox } from "../../ui/country-combobox";
import { CurrencySelect } from "../../ui/currency-select";
import { DateTimePicker } from "../../ui/date-time-picker";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage
} from "../../ui/form";
import { Input } from "../../ui/input";
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle
} from "../../ui/sheet";
import { TimezoneSelect } from "../../ui/timezone-select";

declare module 'country-currency-map';

interface OperatorCreateFormProps {
    operator?: Partial<OperatorFormValues> & { id?: string };
    open?: boolean;
    setOpen?: (open: boolean) => void;
    onSubmitSuccess?: () => void;
    mode?: "create" | "edit";
}

export default function OperatorCreateForm({ operator, open: controlledOpen, setOpen: setControlledOpen, onSubmitSuccess, mode = "create" }: OperatorCreateFormProps) {
    const router = useRouter();
    const {
        form,
        error,
        setError,
        pending,
        setPending,
        slugCheck,
        setSlugCheck,
        filteredCountries,
        selectedCountry,
        timezones,
        currencies,
    } = useOperatorForm();
    const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
    const [domainVerification, setDomainVerification] = useState<DomainVerificationResult | null>(null);
    const [domainChecking, setDomainChecking] = useState(false);
    const open = controlledOpen ?? uncontrolledOpen;
    const setOpen = setControlledOpen ?? setUncontrolledOpen;

    // Pre-fill form if editing
    useEffect(() => {
        if (operator) {
            form.reset({
                ...operator,
            });
        } else {
            form.reset();
        }
        // Reset domain verification when form is reset
        setDomainVerification(null);
    }, [operator, form]);

    async function onSubmit(values: OperatorFormValues) {
        setError(null);
        setPending(true);
        try {
            const operatorTimeZone = form.getValues("timeZone");
            if (!operatorTimeZone) {
                setError("Time zone is required");
                setPending(false);
                return;
            }
            // Only validate createdAt and time for new operators
            if (mode === "create") {
                if (!values.createdAt) {
                    setError("Date is required");
                    setPending(false);
                    return;
                }
                if (!values.time) {
                    setError("Time is required");
                    setPending(false);
                    return;
                }

                // Check if slug is taken before submission
                const slugTaken = await isOperatorSlugTaken(values.slug);
                if (slugTaken) {
                    setError("Slug is already taken");
                    form.setError("slug", { type: "manual", message: "Slug is already taken" });
                    setPending(false);
                    return;
                }
            }
            // Validate required fields for submission
            if (!values.countryCode || values.countryCode === "") {
                setError("Country is required");
                setPending(false);
                return;
            }
            if (!values.currency || values.currency === "") {
                setError("Currency is required");
                setPending(false);
                return;
            }

            // Validate domain if provided
            if (values.domain && values.domain.trim()) {
                if (!domainVerification?.isVerified) {
                    setError("Domain must be verified with Resend before submission");
                    setPending(false);
                    return;
                }
            }
            let result;
            if (operator && operator.id) {
                // When editing, don't update createdAt
                result = await updateOperator(operator.id, {
                    name: values.name,
                    slug: values.slug,
                    domain: values.domain,
                    logo: values.logo,
                    countryCode: values.countryCode,
                    currency: values.currency,
                    timeZone: values.timeZone,
                });
            } else {
                // When creating, convert createdAt to ISO format
                const createdAtIso = toUtcIso(values.createdAt!, values.time, operatorTimeZone);
                result = await createOperator({
                    name: values.name,
                    slug: values.slug,
                    domain: values.domain,
                    logo: values.logo,
                    countryCode: values.countryCode,
                    currency: values.currency,
                    timeZone: values.timeZone,
                    createdAt: createdAtIso,
                });
            }
            if (result.success) {
                setOpen(false);
                form.reset();
                router.refresh();
                onSubmitSuccess?.();
            } else {
                setError(result.error ?? "Unknown error");
                // Handle specific constraint violations
                if (result.error?.includes("operator_slug_unique") || result.error?.includes("duplicate key")) {
                    form.setError("slug", { type: "manual", message: "Slug is already taken" });
                }
            }
        } catch (err) {
            if (err instanceof Error) {
                setError(err.message);
                // Handle database constraint errors
                if (err.message.includes("operator_slug_unique") || err.message.includes("duplicate key")) {
                    form.setError("slug", { type: "manual", message: "Slug is already taken" });
                }
            } else {
                setError("Unknown error");
            }
        } finally {
            setPending(false);
        }
    }

    async function handleSlugBlur(e: React.FocusEvent<HTMLInputElement>) {
        const slug = e.target.value;
        if (!slug) return;
        setSlugCheck({ loading: true, taken: null });
        try {
            const taken = await isOperatorSlugTaken(slug);
            setSlugCheck({ loading: false, taken });
            if (taken) {
                form.setError("slug", { type: "manual", message: "Slug is already taken" });
            }
        } catch {
            setSlugCheck({ loading: false, taken: null });
        }
    }

    async function handleDomainBlur(e: React.FocusEvent<HTMLInputElement>) {
        const domain = e.target.value;
        if (!domain) {
            setDomainVerification(null);
            return;
        }

        setDomainChecking(true);
        setDomainVerification(null);

        try {
            const verification = await verifyDomainWithResend(domain);
            setDomainVerification(verification);

            if (!verification.isVerified) {
                // Don't set form error, just show the custom message
                form.clearErrors("domain");
            } else {
                form.clearErrors("domain");
            }
        } catch (error) {
            setDomainVerification({
                isVerified: false,
                status: "failed",
                error: "Failed to verify domain"
            });
            form.clearErrors("domain");
        } finally {
            setDomainChecking(false);
        }
    }



    return (
        <Sheet open={open} onOpenChange={setOpen} modal={true}>
            <SheetContent className="w-[400px] sm:w-[540px] overflow-y-auto">
                <SheetHeader>
                    <SheetTitle>{mode === "edit" ? "Edit Operator" : "Create Operator"}</SheetTitle>
                    <SheetDescription>
                        {mode === "edit"
                            ? "Edit the details of the operator."
                            : "Fill in the details to create a new operator."}
                    </SheetDescription>
                </SheetHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="p-6 space-y-4 pb-24">
                        {mode === "create" && (
                            <FormField
                                control={form.control}
                                name="createdAt"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Created At (Date & Time)</FormLabel>
                                        <DateTimePicker
                                            value={field.value ?? null}
                                            onChange={(date) => {
                                                field.onChange(date);
                                                // Also update the time field in the form
                                                if (date && form.getValues("timeZone")) {
                                                    const dt = DateTime.fromJSDate(date, { zone: "utc" }).setZone(form.getValues("timeZone"));
                                                    form.setValue("time", dt.toFormat("HH:mm"));
                                                }
                                            }}
                                            timeZone={form.getValues("timeZone") || "Europe/London"}
                                            mode="datetime"
                                            label={undefined}
                                            required
                                        />
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                        )}
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Name</FormLabel>
                                    <FormControl>
                                        <Input {...field} required />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="slug"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Slug</FormLabel>
                                    <FormControl>
                                        <Input {...field} required onBlur={handleSlugBlur} />
                                    </FormControl>
                                    {slugCheck.loading && (
                                        <div className="text-xs text-muted-foreground">Checking slug...</div>
                                    )}
                                    {slugCheck.taken === false && field.value && !form.formState.errors.slug && (
                                        <div className="text-xs text-green-600">Slug is available</div>
                                    )}
                                    {form.formState.errors.slug?.message === "Slug is already taken" && (
                                        <div className="text-xs text-red-600">Slug is already taken</div>
                                    )}
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="domain"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Domain</FormLabel>
                                    <FormControl>
                                        <div className="space-y-2">
                                            <Input
                                                {...field}
                                                onBlur={handleDomainBlur}
                                                placeholder="example.com"
                                            />
                                            {domainChecking && (
                                                <div className="text-xs text-muted-foreground">
                                                    Verifying domain...
                                                </div>
                                            )}
                                            {domainVerification && !domainChecking && (
                                                <div className={`text-xs ${domainVerification.isVerified
                                                    ? 'text-green-600'
                                                    : 'text-red-600'
                                                    }`}>
                                                    {domainVerification.isVerified
                                                        ? '✓ Domain verified'
                                                        : domainVerification.error || `Domain status: ${domainVerification.status}`
                                                    }
                                                </div>
                                            )}
                                        </div>
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="logo"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Logo URL</FormLabel>
                                    <FormControl>
                                        <Input {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="countryCode"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Country</FormLabel>
                                    <CountryCombobox
                                        options={filteredCountries.map((country) => ({
                                            value: country.id,
                                            label: country.name,
                                        }))}
                                        value={field.value}
                                        onChange={field.onChange}
                                        className="w-full"
                                    />
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="currency"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Currency</FormLabel>
                                    <CurrencySelect
                                        value={field.value}
                                        onChange={field.onChange}
                                        options={currencies}
                                        symbols={currencySymbols}
                                        flags={currencyFlags}
                                        disabled={!selectedCountry || currencies.length === 0}
                                        className="w-full"
                                    />
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="timeZone"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Time Zone</FormLabel>
                                    <TimezoneSelect
                                        value={field.value}
                                        onChange={field.onChange}
                                        options={timezones}
                                        disabled={!selectedCountry}
                                        className="w-full"
                                    />
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        {error && <div className="text-red-500 text-sm">{error}</div>}
                        <SheetFooter>
                            <Button type="submit" disabled={pending} className="w-full">
                                {pending ? (mode === "edit" ? "Updating..." : "Creating...") : (mode === "edit" ? "Update" : "Create")}
                            </Button>
                            <SheetClose asChild>
                                <Button type="button" variant="outline" className="w-full">Cancel</Button>
                            </SheetClose>
                        </SheetFooter>
                    </form>
                </Form>
            </SheetContent>
        </Sheet>
    );
} 