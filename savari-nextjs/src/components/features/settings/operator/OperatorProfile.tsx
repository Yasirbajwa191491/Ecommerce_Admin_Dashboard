"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Textarea } from "~/components/ui/textarea";
import { COMPANY_PROFILE_DATA } from "~/constants/Data";
import { useActiveOperatorDetails } from '~/hooks/queries/use-auth';
import { useOperatorSettings, useUpdateOperatorSettings } from '~/hooks/queries/use-operator-settings';
import { formatPhoneNumber } from "~/lib/formatText";
import { useUploadThing } from "~/lib/utils/uploadthing";
import { validateBusinessProfile, type FormErrors } from "~/lib/validations/business-profile";
import type { CompanyInfoType } from "~/types/forms/business-profile";
import { FormField } from "../../shared/FormField";
import { DepositConfig } from "./DepositConfig";
import { OperatorSettingsSkeleton } from "./OperatorSettingsSkeleton";
import { UnsavedChangesBar } from "./UnsavedChangesBar";

type OperatorProfileProps = {};

export default function OperatorProfile({ }: OperatorProfileProps) {
    // All hooks must be at the top, before any conditional returns
    const [form, setForm] = useState<CompanyInfoType>(COMPANY_PROFILE_DATA);
    const [initialForm, setInitialForm] = useState<CompanyInfoType>(COMPANY_PROFILE_DATA);
    const [uploadedLogoFile, setUploadedLogoFile] = useState<File | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [depositRequired, setDepositRequired] = useState<"yes" | "no">("no");
    const [errors, setErrors] = useState<FormErrors>({});
    const [hasChanges, setHasChanges] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [isUploading, setIsUploading] = useState(false);
    const [salesEmailPrefix, setSalesEmailPrefix] = useState<string>("");
    const [initialSalesEmailPrefix, setInitialSalesEmailPrefix] = useState("");
    const [bookingEmailPrefix, setBookingEmailPrefix] = useState<string>("");
    const [initialBookingEmailPrefix, setInitialBookingEmailPrefix] = useState("");
    const [accountsEmailPrefix, setAccountsEmailPrefix] = useState<string>("");
    const [initialAccountsEmailPrefix, setInitialAccountsEmailPrefix] = useState("");

    const { startUpload } = useUploadThing("operatorLogo", {
        onUploadProgress: (progress) => {
            setUploadProgress(progress);
        },
    });

    // TanStack Query hooks
    const { data: settings, isLoading, error } = useOperatorSettings();
    const { data: operatorDetails, isLoading: isLoadingOperator } = useActiveOperatorDetails();
    const updateSettings = useUpdateOperatorSettings();

    // All useEffect hooks
    // Load settings when data is available
    useEffect(() => {
        if (settings) {
            const mappedData = mapServerSettingsToForm(settings);
            setFormData(mappedData);

            // Extract prefix from salesEmail if it exists and operator has domain
            if (settings.salesEmail && operatorDetails?.domain) {
                const emailParts = settings.salesEmail.split('@');
                if (emailParts.length === 2 && emailParts[1] === operatorDetails.domain) {
                    setSalesEmailPrefix(emailParts[0] || "");
                }
            }

            // Extract prefix from bookingEmail if it exists and operator has domain  
            if (settings.bookingEmail && operatorDetails?.domain) {
                const emailParts = settings.bookingEmail.split('@');
                if (emailParts.length === 2 && emailParts[1] === operatorDetails.domain) {
                    setBookingEmailPrefix(emailParts[0] || "");
                }
            }

            // Extract prefix from accountsEmail if it exists and operator has domain  
            if (settings.accountsEmail && operatorDetails?.domain) {
                const emailParts = settings.accountsEmail.split('@');
                if (emailParts.length === 2 && emailParts[1] === operatorDetails.domain) {
                    setAccountsEmailPrefix(emailParts[0] || "");
                }
            }
        } else if (!isLoading) {
            setFormData(COMPANY_PROFILE_DATA);
        }
    }, [settings, operatorDetails, isLoading]);

    // Show error toast if query fails
    useEffect(() => {
        if (error) {
            toast.error("Failed to load settings");
        }
    }, [error]);

    useEffect(() => {
        setForm(prev => ({
            ...prev,
            deposit_required: depositRequired === "yes",
        }));
    }, [depositRequired]);

    useEffect(() => {
        const changesDetected =
            Object.keys(form).some(
                (key) => form[key as keyof CompanyInfoType] !== initialForm[key as keyof CompanyInfoType]
            ) ||
            uploadedLogoFile !== null ||
            salesEmailPrefix !== initialSalesEmailPrefix ||
            bookingEmailPrefix !== initialBookingEmailPrefix ||
            accountsEmailPrefix !== initialAccountsEmailPrefix;

        setHasChanges(changesDetected);
    }, [form, initialForm, uploadedLogoFile, salesEmailPrefix, initialSalesEmailPrefix, bookingEmailPrefix, initialBookingEmailPrefix, accountsEmailPrefix, initialAccountsEmailPrefix]);
    // Helper function to map server settings to form with error handling
    const mapServerSettingsToForm = (settings: any): typeof COMPANY_PROFILE_DATA => {
        try {
            if (!settings) {
                return COMPANY_PROFILE_DATA;
            }

            // Extract sales email prefix if domain exists
            let extractedPrefix = "";

            if (settings.salesEmail && operatorDetails?.domain) {
                const emailParts = settings.salesEmail.split('@');
                if (emailParts.length === 2 && emailParts[1] === operatorDetails.domain) {
                    const prefix = emailParts[0] || "";
                    setSalesEmailPrefix(prefix);
                    setInitialSalesEmailPrefix(prefix);
                }
            }

            // Extract booking email prefix if domain exists
            let extractedBookingPrefix = "";

            if (settings.bookingEmail && operatorDetails?.domain) {
                const emailParts = settings.bookingEmail.split('@');
                if (emailParts.length === 2 && emailParts[1] === operatorDetails.domain) {
                    const prefix = emailParts[0] || "";
                    setBookingEmailPrefix(prefix);
                    setInitialBookingEmailPrefix(prefix);
                }
            }

            // Extract accounts email prefix if domain exists
            let extractedAccountsPrefix = "";

            if (settings.accountsEmail && operatorDetails?.domain) {
                const emailParts = settings.accountsEmail.split('@');
                if (emailParts.length === 2 && emailParts[1] === operatorDetails.domain) {
                    const prefix = emailParts[0] || "";
                    setAccountsEmailPrefix(prefix);
                    setInitialAccountsEmailPrefix(prefix);
                }
            }


            const depositType = settings.depositType
                ? (settings.depositType.toLowerCase() as "percentage" | "fixed")
                : "percentage";

            return {
                logo: settings.logoUrl ?? "",
                email: settings.email ?? "",
                company_name: settings.companyName ?? "",
                phone: settings.phone ?? "",
                vat_number: settings.vatNumber ?? "",
                registration_no: settings.registrationNo ?? "",
                address: settings.address ?? "",
                address_line2: settings.addressLine2 ?? "",
                country: settings.country ?? "",
                city: settings.city ?? "",
                post_code: settings.postCode ?? "",
                deposit_required: settings.depositRequired ?? false,
                deposit_type: depositType,
                deposit_percentage: settings.depositPercentage ?? 0,
                deposit_fixed_amount: Number(settings.depositFixedAmount) || 0,
                bank_details: settings.bankDetails ?? "",
                website: settings.website || "",
                salesEmail: extractedPrefix || "",
                bookingEmail: extractedBookingPrefix || "",
                accountsEmail: extractedAccountsPrefix || "",
            };
        } catch (error) {
            return COMPANY_PROFILE_DATA;
        }
    };

    const setFormData = (data: CompanyInfoType) => {
        const newForm = {
            ...COMPANY_PROFILE_DATA,
            ...data,
            bank_details: data.bank_details || "",
            deposit_percentage: data.deposit_required ? (data.deposit_percentage ?? 0) : 0,
        };

        setInitialForm(newForm);
        setForm(newForm);
        setDepositRequired(data.deposit_required ? "yes" : "no");
    };

    const handleInputChange = (field: keyof CompanyInfoType, value: string) => {
        setForm(prev => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: undefined }));
        }
    };

    const handleLogoClick = async () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";

        input.onchange = async (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (!file) return;

            if (file.size > 2 * 1024 * 1024) {
                setUploadError("File size must be less than 2MB");
                return;
            }

            setIsUploading(true);
            setUploadError(null);
            setUploadProgress(0);

            try {
                const res = await startUpload([file]);
                if (res?.[0]?.url) {
                    setForm(prev => ({ ...prev, logo: res[0]!.url }));
                }
            } catch (error) {
                setUploadError("Failed to upload image");
            } finally {
                setIsUploading(false);
                setUploadProgress(0);
            }
        };

        input.click();
    };

    const validateForm = (): boolean => {
        try {
            const validationResult = validateBusinessProfile(form);
            setErrors(validationResult.errors);
            return validationResult.isValid;
        } catch (error) {
            setErrors({ general: "Validation failed. Please check your inputs." });
            return false;
        }
    };

    const handleSave = async () => {
        if (!validateForm()) return;

        const formData = new FormData();
        // Company Information
        formData.append("companyName", form.company_name);
        formData.append("email", form.email || "");

        // Handle sales email - combine prefix with domain if both exist
        let salesEmail = "";
        if (salesEmailPrefix && operatorDetails?.domain) {
            salesEmail = `${salesEmailPrefix}@${operatorDetails.domain}`;
        }
        formData.append("salesEmail", salesEmail);

        // Handle booking email - combine prefix with domain if both exist
        let bookingEmail = "";
        if (bookingEmailPrefix && operatorDetails?.domain) {
            bookingEmail = `${bookingEmailPrefix}@${operatorDetails.domain}`;
        }
        formData.append("bookingEmail", bookingEmail);

        // Handle accounts email - combine prefix with domain if both exist
        let accountsEmail = "";
        if (accountsEmailPrefix && operatorDetails?.domain) {
            accountsEmail = `${accountsEmailPrefix}@${operatorDetails.domain}`;
        }
        formData.append("accountsEmail", accountsEmail);

        formData.append("phone", form.phone);
        formData.append("vatNumber", form.vat_number || "");
        formData.append("registrationNo", form.registration_no || "");
        formData.append("address", form.address);
        formData.append("addressLine2", form.address_line2 || "");
        formData.append("country", form.country);
        formData.append("city", form.city);
        formData.append("postCode", form.post_code);
        formData.append("logoUrl", form.logo || '');

        // Deposit Configuration
        formData.append("depositRequired", form.deposit_required ? "on" : "off");
        if (form.deposit_required) {
            formData.append("depositType", form.deposit_type === "percentage" ? "Percentage" : "Fixed");
            formData.append(
                "depositPercentage",
                form.deposit_type === "percentage" ? form.deposit_percentage.toString() : "0"
            );
            formData.append(
                "depositFixedAmount",
                form.deposit_type === "fixed" ? (form.deposit_fixed_amount ?? 0).toString() : "0"
            );
        } else {
            formData.append("depositType", "Percentage");
            formData.append("depositPercentage", "0");
            formData.append("depositFixedAmount", "0");
        }
        formData.append("website", form.website || "");

        // Bank Details
        formData.append("bank_details", form.bank_details);

        updateSettings.mutate(formData, {
            onSuccess: (result) => {
                if (result?.success && result.data) {
                    const updatedData = mapServerSettingsToForm(result.data);
                    setInitialForm(updatedData);
                    setForm(updatedData);
                    setUploadedLogoFile(null);
                    setUploadError(null);
                    setErrors({});
                    // toast.success("Settings saved successfully");
                }
            },
            onError: (error) => {
                const errorMessage = error instanceof Error ? error.message : "Failed to save settings";
                toast.error(errorMessage);
                setErrors({ general: errorMessage });
            }
        });
    };

    const handleReset = () => {
        setForm(initialForm);
        setUploadError(null);
        setDepositRequired(initialForm.deposit_required ? "yes" : "no");
        setErrors({});
    };

    const handlePhoneChange = (formattedValue: string) => {
        const rawValue = formattedValue.replace(/\D/g, '');
        handleInputChange("phone", rawValue);
    };

    const displayPhone = form.phone ? formatPhoneNumber(form.phone) : "";

    // Show loading only if settings are loading - operator details can load separately
    if (isLoading) {
        return <OperatorSettingsSkeleton />;
    }

    // Show error state if there's an error and no cached data
    if (error && !settings) {
        return (
            <main className="w-full space-y-8">
                <div className="rounded-md border border-red-200 bg-red-50 p-4">
                    <div className="flex">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <h3 className="text-sm font-medium text-red-800">
                                Failed to Load Settings
                            </h3>
                            <div className="mt-2 text-sm text-red-700">
                                <p>
                                    Unable to load operator settings. This might be the first time accessing settings.
                                </p>
                                <button
                                    onClick={() => window.location.reload()}
                                    className="mt-2 text-sm underline hover:no-underline"
                                >
                                    Try Again
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        );
    }

    return (
        <main className="w-full space-y-8">
            {errors.general && (
                <div className="mb-4 rounded-lg bg-red-100 p-4 text-sm text-red-700">
                    {errors.general}
                </div>
            )}

            <UnsavedChangesBar
                hasChanges={hasChanges}
                loading={updateSettings.isPending}
                onSave={handleSave}
                onReset={handleReset}
            />

            <section>
                <p className="text-secondary-foreground text-base font-medium">Logo</p>
                <p className="text-muted-foreground text-sm">
                    Click on the "Change" button to upload a custom one from your files.
                </p>

                <article className="mt-4 w-[100px]">
                    <div onClick={handleLogoClick} className="flex h-[92px] w-full items-center justify-center overflow-hidden rounded-lg border-6 border-[#EAECF0]">
                        {form.logo ? (
                            <img
                                src={form.logo}
                                alt="Logo"
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="text-muted-foreground text-center text-sm">
                                {isUploading ? (
                                    <div className="flex flex-col items-center">
                                        <span>Uploading...</span>
                                        <span className="text-xs">{uploadProgress}%</span>
                                    </div>
                                ) : (
                                    "Upload Logo"
                                )}
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handleLogoClick}
                        disabled={isUploading}
                        className="mt-2 text-center flex justify-center w-full text-sm text-[#446af0] hover:text-[#3a5bd9] cursor-pointer disabled:cursor-not-allowed"
                    >
                        {form.logo
                            ? (isUploading ? `Uploading (${uploadProgress}%)` : "Change")
                            : 'Upload'
                        }
                    </button>

                </article>
                {uploadError && (
                    <p className="mt-2 text-start text-sm text-red-500">
                        {uploadError}
                    </p>
                )}
            </section>

            <hr className="border-border my-8" />

            <section>
                <p className="text-secondary-foreground text-base font-medium">
                    Organization details
                </p>

                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                    <FormField
                        label="Name"
                        value={form.company_name}
                        onChange={(value) => handleInputChange("company_name", value)}
                        placeholder="Enter company name"
                        error={errors.company_name}
                    />

                    <FormField
                        label="Email"
                        value={form.email}
                        onChange={(value) => handleInputChange("email", value)}
                        type="email"
                        placeholder="Enter email"
                        error={errors.email}
                    />

                    {/* Sales Email Field with Domain */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
                            Sales Email
                        </label>
                        {isLoading ? (
                            <div className="animate-pulse">
                                <div className="h-10 bg-gray-200 rounded-md"></div>
                                <div className="text-xs text-gray-500 mt-1">Loading domain information...</div>
                            </div>
                        ) : operatorDetails?.domain ? (
                            <div className="flex">
                                <input
                                    type="text"
                                    value={salesEmailPrefix}
                                    onChange={(e) => {
                                        const value = e.target.value.replace(/@/g, ''); // remove any @
                                        setSalesEmailPrefix(value);
                                    }}
                                    placeholder="info"
                                    className="flex-1 rounded-l-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                                <div className="flex items-center rounded-r-md border border-l-0 border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-500">
                                    @{operatorDetails.domain}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-md border border-orange-200 bg-orange-50 p-3">
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <svg className="h-5 w-5 text-orange-400" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                    <div className="ml-3">
                                        <h3 className="text-sm font-medium text-orange-800">
                                            Domain Required
                                        </h3>
                                        <div className="mt-2 text-sm text-orange-700">
                                            <p>
                                                To set up a sales email, please add a domain to your operator settings first.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        {errors.salesEmail && (
                            <p className="text-sm text-red-600">{errors.salesEmail}</p>
                        )}
                    </div>

                    {/* Booking Email Field with Domain */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
                            Booking Email
                        </label>
                        {isLoading ? (
                            <div className="animate-pulse">
                                <div className="h-10 bg-gray-200 rounded-md"></div>
                                <div className="text-xs text-gray-500 mt-1">Loading domain information...</div>
                            </div>
                        ) : operatorDetails?.domain ? (
                            <div className="flex">
                                <input
                                    type="text"
                                    value={bookingEmailPrefix}
                                    onChange={(e) => {
                                        const value = e.target.value.replace(/@/g, ''); // remove any @
                                        setBookingEmailPrefix(value);
                                    }}
                                    placeholder="bookings"
                                    className="flex-1 rounded-l-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                                <div className="flex items-center rounded-r-md border border-l-0 border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-500">
                                    @{operatorDetails.domain}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-md border border-orange-200 bg-orange-50 p-3">
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <svg className="h-5 w-5 text-orange-400" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                    <div className="ml-3">
                                        <h3 className="text-sm font-medium text-orange-800">
                                            Domain Required
                                        </h3>
                                        <div className="mt-2 text-sm text-orange-700">
                                            <p>
                                                To set up a booking email, please add a domain to your operator settings first.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        {errors.bookingEmail && (
                            <p className="text-sm text-red-600">{errors.bookingEmail}</p>
                        )}
                    </div>

                    {/* Accounts Email Field with Domain */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-gray-700">
                            Accounts Email
                        </label>
                        {isLoading ? (
                            <div className="animate-pulse">
                                <div className="h-10 bg-gray-200 rounded-md"></div>
                                <div className="text-xs text-gray-500 mt-1">Loading domain information...</div>
                            </div>
                        ) : operatorDetails?.domain ? (
                            <div className="flex">
                                <input
                                    type="text"
                                    value={accountsEmailPrefix}
                                    onChange={(e) => {
                                        const value = e.target.value.replace(/@/g, ''); // remove any @
                                        setAccountsEmailPrefix(value);
                                    }}
                                    placeholder="accounts"
                                    className="flex-1 rounded-l-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                                <div className="flex items-center rounded-r-md border border-l-0 border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-500">
                                    @{operatorDetails.domain}
                                </div>
                            </div>
                        ) : (
                            <div className="rounded-md border border-orange-200 bg-orange-50 p-3">
                                <div className="flex">
                                    <div className="flex-shrink-0">
                                        <svg className="h-5 w-5 text-orange-400" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                        </svg>
                                    </div>
                                    <div className="ml-3">
                                        <h3 className="text-sm font-medium text-orange-800">
                                            Domain Required
                                        </h3>
                                        <div className="mt-2 text-sm text-orange-700">
                                            <p>
                                                To set up an accounts email, please add a domain to your operator settings first.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                        {errors.accountsEmail && (
                            <p className="text-sm text-red-600">{errors.accountsEmail}</p>
                        )}
                    </div>

                    <FormField
                        label="Phone"
                        value={displayPhone}
                        onChange={handlePhoneChange}
                        type="text"
                        placeholder="+1 (123) 123-1234"
                        error={errors.phone}
                    />

                    <FormField
                        label="VAT Number"
                        value={form.vat_number}
                        onChange={(value) => handleInputChange("vat_number", value)}
                        type="text"
                        placeholder="Enter VAT number"
                        error={errors.vat_number}
                    />

                    <FormField
                        label="Registration Number"
                        value={form.registration_no}
                        onChange={(value) => handleInputChange("registration_no", value)}
                        type="number"
                        placeholder="Enter registration number"
                        error={errors.registration_no}
                    />
                </div>

                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                    <FormField
                        label="Line1 Address"
                        value={form.address}
                        onChange={(value) => handleInputChange("address", value)}
                        placeholder="Enter address"
                        error={errors.address}
                    />

                    <FormField
                        label="Line2 Address (optional)"
                        value={form.address_line2}
                        onChange={(value) => handleInputChange("address_line2", value)}
                        placeholder="Enter address line 2"
                    />
                </div>

                <div className="mt-6 grid gap-6 sm:grid-cols-3">
                    <FormField
                        label="City"
                        value={form.city}
                        onChange={(value) => handleInputChange("city", value)}
                        placeholder="Enter city"
                        error={errors.city}
                    />

                    <FormField
                        label="Postcode"
                        value={form.post_code}
                        onChange={(value) => handleInputChange("post_code", value)}
                        placeholder="Enter postal code"
                        error={errors.post_code}
                    />

                    <FormField
                        label="Country"
                        value={form.country}
                        onChange={(value) => handleInputChange("country", value)}
                        placeholder="Enter country"
                        error={errors.country}
                    />
                </div>
            </section>

            <DepositConfig
                data={{
                    deposit_required: form.deposit_required,
                    deposit_type: form.deposit_type,
                    deposit_percentage: form.deposit_percentage,
                    deposit_fixed_amount: form.deposit_fixed_amount,
                }}
                onChange={(newConfig) => {
                    setForm(prev => ({ ...prev, ...newConfig }));
                }}
                errors={{
                    deposit_percentage: errors.deposit_percentage,
                    deposit_fixed_amount: errors.deposit_fixed_amount,
                }}
            />


            <hr className="border-border my-8" />

            <section>
                <p className="text-secondary-foreground text-base font-medium">
                    Bank Details
                </p>
                <p className="text-muted-foreground text-sm mb-6">
                    These details will be used for payouts and financial transactions.
                </p>

                <div className="grid gap-6">
                    <div className="space-y-2">
                        {/* <label className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                            Bank Details
                        </label> */}
                        <Textarea
                            value={form.bank_details}
                            onChange={(e) => handleInputChange("bank_details", e.target.value)}
                            placeholder="Enter bank account details (account number, routing number, bank name, etc.)"
                            className="min-h-[120px]"
                        />
                        {errors.bank_details && (
                            <p className="text-sm font-medium text-destructive">
                                {errors.bank_details}
                            </p>
                        )}
                    </div>
                </div>
            </section>

            <div className="h-24" />
        </main>
    );
}