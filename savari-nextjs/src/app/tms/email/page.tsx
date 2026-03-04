"use client";

import { useQueryClient } from "@tanstack/react-query";
import { debounce } from "lodash";
import { Loader2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { EmailTemplateSelector } from "~/components/features/jobs/pdf/EmailTemplateSelector";
import { BackToBookingButton } from "~/components/features/shared/BackToBookingButton";
import EditorTemplate from "~/components/features/shared/text-editor";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useDrivers, useLuggageTypes, useVehicleClasses, useVehicles, useVehicleTypes } from "~/hooks";
import {
    useActiveOperator,
    useOperatorCurrencySign,
    useOperatorTimezone,
} from "~/hooks/queries/use-auth";
import { useEmailTemplates } from "~/hooks/queries/use-email-template";
import { useInvoice } from "~/hooks/queries/use-invoices";
import { useUpdateJobStatus } from "~/hooks/queries/use-jobs";
import { useJourneyTypes } from "~/hooks/queries/use-journey-type";
import { useOperatorSettings } from "~/hooks/queries/use-operator-settings";
import { usePuppeteerPDF } from "~/hooks/usePuppeteerPDF";
import { encodeId } from "~/lib/utils/idHasher";
import { getBaseUrl } from "~/lib/utils/payment-urls";
import type { TransformedJob } from "~/lib/validations/jobs";
import {
    emailSchema,
    validateEmailData,
    type EmailData,
} from "~/lib/validations/send-email";
import { getJobById } from "~/server/jobs";
import { sendEmailAction } from "~/server/send-as-email";
import type { Driver, Vehicle } from "~/types";

type ShortcodeReplacements = {
    customer_first_name: string;
    customer_last_name: string;
    job_id: string;
    online_customer_url: string;
    driver_details: string;
    invoice_payment_url: string;
};

type DocumentType = "quote" | "booking" | "invoice";

const isValidType = (type: string | null): type is DocumentType => {
    return type === "quote" || type === "booking" || type === "invoice";
};
const betterBaseURL = getBaseUrl();

// Server action types - simplified for this component
type GetJobByIdResult = any;

const EmailFormFields = ({
    emailData,
    showEmailAsTag,
    showInput,
    validationErrors,
    handleInputChange,
    handleKeyDown,
    handleRemoveEmail,
    setShowInput,
}: {
    emailData: EmailData;
    showEmailAsTag: { to: boolean; cc: boolean; bcc: boolean };
    showInput: { cc: boolean; bcc: boolean };
    validationErrors: Record<string, string[]>;
    handleInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    handleKeyDown: (
        e: React.KeyboardEvent<HTMLInputElement>,
        field: "to" | "cc" | "bcc",
    ) => void;
    handleRemoveEmail: (field: "to" | "cc" | "bcc") => void;
    setShowInput: React.Dispatch<
        React.SetStateAction<{ cc: boolean; bcc: boolean }>
    >;
}) => {
    const renderEmailField = (field: "to" | "cc" | "bcc", label: string) => {
        const errors = validationErrors[field] || [];

        return (
            <div className="flex items-center gap-4">
                <label className="block text-base font-medium whitespace-nowrap text-black">
                    {label}:
                </label>
                <div className="relative flex-1">
                    {showEmailAsTag[field] ? (
                        <div className="flex w-full items-center justify-between rounded-full bg-[#F1F5F9] p-1.5">
                            <div className="inline-flex items-center rounded-full bg-[#F8FAFC] px-3 py-1">
                                <span className="mr-2 text-sm text-black">
                                    {emailData[field]}
                                </span>
                                <button onClick={() => handleRemoveEmail(field)}>
                                    <X className="h-4 w-4 cursor-pointer text-[#A1A1AA]" />
                                </button>
                            </div>
                            {field === "to" && !(showInput.cc || emailData.cc || showEmailAsTag.cc) && (
                                <Button
                                    variant="outline"
                                    className="cursor-pointer rounded-full"
                                    onClick={() => setShowInput((p) => ({ ...p, cc: true }))}
                                >
                                    CC
                                </Button>
                            )}
                            {field === "cc" && !(showInput.bcc || emailData.bcc || showEmailAsTag.bcc) && (
                                <Button
                                    variant="outline"
                                    className="cursor-pointer rounded-full"
                                    onClick={() => setShowInput((p) => ({ ...p, bcc: true }))}
                                >
                                    BCC
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-1">
                            <Input
                                name={field}
                                type="email"
                                placeholder={`${field}@example.com`}
                                value={emailData[field]}
                                onChange={handleInputChange}
                                onKeyDown={(e) => handleKeyDown(e, field)}
                                className={`h-10 w-full rounded-full ${errors.length > 0 ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                            />
                            {errors.length > 0 && (
                                <p className="mt-1 text-sm text-red-500">{errors[0]}</p>
                            )}
                        </div>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-2">
            {renderEmailField("to", "To")}
            {(showInput.cc || emailData.cc || showEmailAsTag.cc) && renderEmailField("cc", "CC")}
            {(showInput.bcc || emailData.bcc || showEmailAsTag.bcc) && renderEmailField("bcc", "BCC")}
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:gap-4">
                <label className="whitespace-nowrap">Subject:</label>
                <div className="w-full space-y-1">
                    <Input
                        name="subject"
                        placeholder="Email subject"
                        value={emailData.subject}
                        onChange={handleInputChange}
                        className={`w-full ${validationErrors.subject ? "border-red-500 focus-visible:ring-red-500" : "border-none shadow-none"}`}
                    />
                    {validationErrors.subject?.map((error, index) => (
                        <p key={index} className="mt-1 text-sm text-red-500">
                            {error}
                        </p>
                    ))}
                </div>
            </div>
        </div>
    );
};

const PDFPreview = ({
    isGenerating,
    pdfUrl,
    error,
    getPDFUrl,
}: {
    isGenerating: boolean;
    pdfUrl: string | null;
    error: string | null;
    getPDFUrl: () => Promise<void>;
}) => {
    if (isGenerating) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-3">
                <Loader2 className="text-destructive h-8 w-8 animate-spin" />
                <p>Generating PDF preview...</p>
            </div>
        );
    }

    if (pdfUrl) {
        return (
            <iframe
                src={pdfUrl}
                className="h-full min-h-[300px] w-full max-w-full border-none"
                title="PDF Preview"
            />
        );
    }

    if (error) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-red-500">
                <p>Failed to generate PDF</p>
                <Button variant="outline" onClick={() => getPDFUrl()}>
                    Retry
                </Button>
            </div>
        );
    }

    return null;
};

function EmailPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const queryClient = useQueryClient();

    const { mutateAsync: updateJobStatus, isPending: isUpdatingStatus } =
        useUpdateJobStatus();
    const { data: operatorData, isLoading: isOperatorLoading } =
        useOperatorSettings();

    const operatorTimeZone = useOperatorTimezone();
    const currencySign = useOperatorCurrencySign();

    const { data: vehicleClasses = [], isLoading: isLoadingVehicleClasses } =
        useVehicleClasses();
    const { data: luggageTypes = [], isLoading: isLoadingLuggageTypes } =
        useLuggageTypes();
    const { data: journeyTypes = [], isLoading: isLoadingJourneyTypes } =
        useJourneyTypes();
    const { data: vehicleTypes = [], isLoading: isLoadingVehicleTypes } =
        useVehicleTypes();


    const { data: allDriversData, isLoading: isDriverLoading } = useDrivers({});
    const { data: allVehicles, isLoading: isVehiclesLoading } = useVehicles({})

    const drivers = (allDriversData?.data || []) as unknown as Driver[];
    const vehicles = (allVehicles?.data || []) as Vehicle[];

    const typeParam = searchParams.get("type");
    const type = isValidType(typeParam) ? typeParam : null;

    const idParam = searchParams.get("id");
    const id = idParam && !isNaN(Number(idParam)) ? Number(idParam) : null;

    const [job, setJob] = useState<TransformedJob | null>(null);
    const [isLoadingJob, setIsLoadingJob] = useState(
        type === "invoice" ? false : true,
    );
    const [jobError, setJobError] = useState<string | null>(null);
    const [emailData, setEmailData] = useState<EmailData>({
        to: "",
        cc: "",
        bcc: "",
        subject: "",
    });
    const [showEmailAsTag, setShowEmailAsTag] = useState({
        to: false,
        cc: false,
        bcc: false,
    });
    const [showInput, setShowInput] = useState({
        cc: false,
        bcc: false,
    });
    const [validationErrors, setValidationErrors] = useState<
        Record<string, string[]>
    >({});
    const [editorContent, setEditorContent] = useState("<p></p>");
    const [editorKey, setEditorKey] = useState(0);
    const [searchValue, setSearchValue] = useState("");
    const [debouncedSearchValue, setDebouncedSearchValue] = useState("");
    const [page, setPage] = useState(1);
    const pageSize = 10;

    const [isSending, setIsSending] = useState(false);

    const { data: invoice, isLoading: isInvoiceLoading } = useInvoice(
        type === "invoice" ? id || 0 : 0,
    );
    const activeOperator = useActiveOperator();
    const operatorId = activeOperator?.id;

    const { data: templatesData, isLoading: isLoadingTemplates } =
        useEmailTemplates({
            search: debouncedSearchValue,
            page,
            limit: pageSize,
        });

    const [betterAuthUrl, setBetterAuthUrl] = useState("");
    useEffect(() => {
        const fetchAuthUrl = async () => {
            try {
                const response = await fetch("/api/auth-url");
                const data = await response.json();
                setBetterAuthUrl(data.url);
            } catch (error) {
                // Fallback to empty string or a default value
                setBetterAuthUrl("");
            }
        };
        fetchAuthUrl();
    }, []);

    const {
        state: { isGenerating, pdfUrl, error, generatedBlob },
        generatePDF,
        getPDFUrl,
    } = usePuppeteerPDF({
        type: type as 'quote' | 'booking' | 'invoice',
        id: id || 0,
        autoGenerate: !!id,
    });

    // Derived states - simplified
    const isLoading =
        isLoadingJob ||
        isOperatorLoading ||
        isInvoiceLoading;

    const hasPaymentRemaining = (invoice: any): boolean => {
        if (!invoice) return false;
        const paymentRequiredStatuses = ["Unpaid", "Part Paid"];
        if (paymentRequiredStatuses.includes(invoice.status)) {
            return true;
        }
        const dueAmount = Number(invoice.dueAmount || 0);
        return dueAmount > 0;
    };

    // Data fetching
    const fetchJob = useCallback(async (jobId: number) => {
        setIsLoadingJob(true);
        setJobError(null);
        try {
            const result = await getJobById(jobId);
            if (result && result.success) {
                setJob(result.data as any || null);
            } else {
                throw new Error((result && result.error) || "Failed to fetch job");
            }
        } catch (error) {
            setJobError(
                error instanceof Error ? error.message : "Failed to fetch job",
            );
            toast.error("Failed to load job data");
        } finally {
            setIsLoadingJob(false);
        }
    }, []);

    useEffect(() => {
        if (id && type !== "invoice") {
            fetchJob(id);
        }
    }, [id, fetchJob, type]);

    useEffect(() => {
        if (type === "invoice") {
            // For invoices, prioritize business email if available, otherwise use customer email
            const customerEmail = invoice?.customer?.email;
            const businessEmail = invoice?.business?.email;

            // Determine primary recipient (TO) and CC
            let primaryEmail = customerEmail; // Default to customer
            let ccEmail = "";

            // If business customer with business email, send to business and CC customer
            if (businessEmail && invoice?.business?.name) {
                const businessResult = emailSchema.shape.to.safeParse(businessEmail);
                if (businessResult.success) {
                    primaryEmail = businessEmail;
                    // CC customer if different from business email
                    if (customerEmail && customerEmail !== businessEmail) {
                        const customerResult = emailSchema.shape.to.safeParse(customerEmail);
                        if (customerResult.success) {
                            ccEmail = customerEmail;
                        }
                    }
                }
            }

            // Set the primary recipient
            if (primaryEmail) {
                const result = emailSchema.shape.to.safeParse(primaryEmail);
                if (result.success) {
                    setEmailData((prev) => ({
                        ...prev,
                        to: primaryEmail,
                        cc: ccEmail, // Set CC to customer email if applicable
                    }));
                    setShowEmailAsTag((prev) => ({
                        ...prev,
                        to: true,
                        cc: !!ccEmail, // Show CC tag if we have a CC email
                    }));
                }
            }
        } else {
            if (job?.customer?.email) {
                const result = emailSchema.shape.to.safeParse(job.customer.email);
                if (result.success) {
                    setEmailData((prev) => ({
                        ...prev,
                        to: job?.customer?.email || "",
                    }));
                    setShowEmailAsTag((prev) => ({
                        ...prev,
                        to: true,
                    }));
                }
            }
        }
    }, [job, invoice, type]);

    useEffect(() => {
        const hasRequiredData =
            type === "invoice" ? invoice && operatorData : job && operatorData;
        if (hasRequiredData && !pdfUrl && !isGenerating && !error) {
            getPDFUrl();
        }
    }, [
        job,
        operatorData,
        invoice,
        type,
        pdfUrl,
        isGenerating,
        error,
        getPDFUrl,
    ]);

    const debouncedSearch = useCallback(
        debounce((value: string) => {
            setDebouncedSearchValue(value);
            setPage(1);
        }, 500),
        [],
    );

    useEffect(() => {
        debouncedSearch(searchValue);
        return () => debouncedSearch.cancel();
    }, [searchValue, debouncedSearch]);

    const getReplacements = useCallback((): ShortcodeReplacements => {
        if (!operatorId || !id) {
            return {
                customer_first_name: "",
                customer_last_name: "",
                job_id: "",
                online_customer_url: "",
                invoice_payment_url: "",
                driver_details: "",
            };
        }

        const numericId = Number(id);
        if (isNaN(numericId)) {
            return {
                customer_first_name: "",
                customer_last_name: "",
                job_id: "",
                online_customer_url: "",
                invoice_payment_url: "",
                driver_details: "",
            };
        }

        const hashedId = encodeId(numericId);
        const baseCustomerUrl = `${betterBaseURL}/customer/${operatorId}/${hashedId}`;

        // Payment URL for invoices - always generate URL for invoice type regardless of payment status
        // This allows customers to view payment history even for paid invoices
        const invoicePaymentUrl =
            type === "invoice" && invoice && operatorId && hashedId
                ? `${betterBaseURL}/customer/payment/${operatorId}/${hashedId}`
                : "";

        // Debug logging for invoice payment URL generation
        if (type === "invoice") {
            console.log("Invoice Payment URL Debug:", {
                invoice: !!invoice,
                operatorId,
                hashedId,
                invoiceStatus: invoice?.status,
                dueAmount: invoice?.dueAmount,
                hasPaymentRemaining: invoice ? hasPaymentRemaining(invoice) : false,
                finalUrl: invoicePaymentUrl
            });
        }


        const customerData = type === "invoice" ? invoice?.customer : job?.customer;
        const documentPrefix = type === "invoice" ? invoice?.invoiceNumber : job?.prefix;

        // For invoices, use the job ID from the first invoice item for the customer URL
        let customerUrl = baseCustomerUrl;
        if (type === "invoice" && invoice?.items && invoice.items.length > 0) {
            const firstJobId = invoice.items[0]?.jobId;
            if (firstJobId) {
                const hashedJobId = encodeId(firstJobId);
                customerUrl = `${betterBaseURL}/customer/${operatorId}/${hashedJobId}`;
            }
        }

        return {
            customer_first_name: customerData?.firstName || "",
            customer_last_name: customerData?.lastName || "",
            job_id: documentPrefix,
            online_customer_url: customerUrl,
            invoice_payment_url: invoicePaymentUrl,
            driver_details: "",
        };
    }, [operatorId, id, job, type, invoice]);


    const getDriverDetailsHtml = useCallback((): string => {
        if (!job?.journeys || job.journeys.length === 0) {
            return "<p>No journey information available</p>";
        }

        const parts: string[] = ["<div style='font-family: Arial, sans-serif;'>"];

        job.journeys.forEach((journey, index) => {
            parts.push(`
        <div style='margin-bottom: 15px;'>
            <h3 style='margin: 0 0 5px 0; font-size: 16px; color: #333;'>
                ${journey.name || `Journey ${index + 1}`}
            </h3>
        `);

            const hasAssignedDrivers = journey.movements?.some(
                (m) => (m as any)?.status === "Assigned" || (m as any)?.status === "Dispatched"
            );

            if (!hasAssignedDrivers) {
                parts.push(`
            <p style='margin: 0; color: #666; font-size: 14px;'>
                Driver: Not yet assigned
            </p>
        `);
            } else {
                parts.push("<ul style='margin: 5px 0 0 0; padding-left: 20px;'>");

                journey.movements?.forEach((movement, movIndex) => {
                    const driver = (movement as any)?.driver?.[0];
                    const vehicle = (movement as any)?.vehicle?.[0];

                    const isAssigned = (movement as any)?.status === "Assigned" ||
                        (movement as any)?.status === "Dispatched";

                    parts.push(`
                 <li style='margin-bottom: 8px;'>
                    <div style='font-weight: bold;'>Vehicle ${movIndex + 1}:</div>
                    ${isAssigned
                            ? `
                        <div>Driver: ${driver ? `${driver.firstName} ${driver.lastName || ''}`.trim() : "-"}</div>
                        <div>Phone: ${driver?.phoneNumber || "Not provided"}</div>
                        <div>Vehicle: ${vehicle?.registrationNumber || vehicle?.nickname || "-"}</div>
                        <div>Class: ${vehicle?.className || "-"}</div>
                        `
                            : `<div style='color: #666;'>Driver not yet assigned</div>`
                        }
                </li>
            `);
                });

                parts.push("</ul>");
            }

            parts.push("</div>");
        });

        parts.push("</div>");
        return parts.join("");
    }, [job]);


    const replaceShortcodes = useCallback(
        (content: string): string => {
            const replacements = getReplacements();

            let processedContent = content.replace(
                /<span[^>]*style="[^"]*color:\s*rgb\(37,\s*99,\s*235\)[^"]*"[^>]*>(.*?)<\/span>/gi,
                (_, inner) => inner
            );

            processedContent = processedContent.replace(
                /\{driver_details\}/g,
                getDriverDetailsHtml(),
            );

            processedContent = processedContent.replace(/\{(\w+)\}/g, (_, key) => {
                switch (key) {
                    case "customer_first_name":
                    case "customer_last_name":
                    case "job_id":
                        return (replacements as any)[key] || "";

                    case "online_customer_url": {
                        // Always use the job view URL, never redirect to payment
                        return `<a href="${replacements.online_customer_url}" target="_blank" rel="noopener noreferrer" style="color: #2563eb !important; text-decoration: underline !important;">View Job Details</a>`;
                    }

                    case "invoice_payment_url":
                        if (type === "invoice" && replacements.invoice_payment_url) {
                            return `<a href="${replacements.invoice_payment_url}" target="_blank" rel="noopener noreferrer" style="color: #2563eb !important; text-decoration: underline !important;">Pay Invoice Online</a>`;
                        }
                        return "";

                    default:
                        return `{${key}}`;
                }
            });

            return processedContent;
        },
        [getReplacements, getDriverDetailsHtml, type, invoice, hasPaymentRemaining],
    );


    const handleTemplateSelect = useCallback(
        (template: { subject: string; content: string }) => {
            if (!operatorId || !id) {
                toast.error("Operator or document ID not available");
                return;
            }

            const numericId = Number(id);
            if (isNaN(numericId)) {
                toast.error("Invalid document ID");
                return;
            }

            const newSubject = replaceShortcodes(template.subject);
            const newContent = replaceShortcodes(template.content);

            setEmailData((prev) => ({ ...prev, subject: newSubject }));
            setEditorContent(newContent);
            setEditorKey((prev) => prev + 1);
        },
        [operatorId, id, replaceShortcodes],
    );

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setEmailData((prev) => ({ ...prev, [name]: value }));
    };

    const handleKeyDown = (
        e: React.KeyboardEvent<HTMLInputElement>,
        field: "to" | "cc" | "bcc",
    ) => {
        if (["Enter", "Tab"].includes(e.key)) {
            e.preventDefault();
            if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailData[field])) {
                setShowEmailAsTag((prev) => ({ ...prev, [field]: true }));
                setEmailData((prev) => ({ ...prev, [field]: emailData[field].trim() }));
            }
        }
    };

    const handleRemoveEmail = (field: "to" | "cc" | "bcc") => {
        setShowEmailAsTag((prev) => ({ ...prev, [field]: false }));
        setEmailData((prev) => ({ ...prev, [field]: "" }));
        if (field === "cc") setShowInput((prev) => ({ ...prev, cc: false }));
        if (field === "bcc") setShowInput((prev) => ({ ...prev, bcc: false }));
    };

    const handleSendEmail = async () => {
        const validation = validateEmailData(emailData);
        setValidationErrors((validation.errors as Record<string, string[]>) || {});
        if (!validation.success) {
            return;
        }
        if (!editorContent || editorContent === "<p></p>") {
            return toast.error("Email content cannot be empty");
        }

        setIsSending(true);

        try {
            let blobToAttach = generatedBlob;
            if (!blobToAttach) {
                blobToAttach = await generatePDF();
                if (!blobToAttach) throw new Error("Failed to generate PDF");
            }

            let processedContent = replaceShortcodes(editorContent);
            const processedSubject = replaceShortcodes(emailData.subject);

            // Auto-append payment URL for all invoices (allows viewing payment history even if paid)
            if (type === "invoice" && invoice) {
                const replacements = getReplacements();
                const paymentLinkHtml = `<a href="${replacements.invoice_payment_url}" target="_blank" rel="noopener noreferrer">View Invoice & Payment Details</a>`;

                // Check if payment URL is not already in the content
                const hasExistingPaymentLink =
                    processedContent.includes(replacements.invoice_payment_url) ||
                    processedContent.includes("Pay Invoice Online") ||
                    (processedContent.includes("payment") &&
                        processedContent.includes(invoice.id?.toString() || ""));

                if (!hasExistingPaymentLink && replacements.invoice_payment_url) {
                    // Dynamic payment section based on invoice payment status
                    const hasPayment = hasPaymentRemaining(invoice);
                    const sectionTitle = hasPayment ? "💳 Payment Required" : "📋 Invoice Details";
                    const sectionText = hasPayment
                        ? `This invoice has an outstanding balance of <strong>£${(invoice.dueAmount / 100).toFixed(2)}</strong>. Click the link below to make a secure online payment:`
                        : "Click the link below to view invoice details and payment history:";
                    const buttonText = hasPayment ? "Pay Invoice Online" : "View Invoice Details";

                    const paymentSection = `
                        <div style="background-color: #f0f9ff; border: 1px solid #0ea5e9; border-radius: 8px; padding: 16px; margin: 20px 0; font-family: Arial, sans-serif;">
                            <h3 style="color: #0369a1; margin: 0 0 8px 0; font-size: 16px; font-weight: bold;">${sectionTitle}</h3>
                            <p style="margin: 0 0 12px 0; color: #374151; line-height: 1.5;">${sectionText}</p>
                            <div style="text-align: center; margin: 16px 0;">
                                <div style="display: inline-block; background-color: #0ea5e9; padding: 12px 24px; border-radius: 6px;">
                                    ${paymentLinkHtml.replace(/View Invoice & Payment Details|Pay Invoice Online/, `<span style="color: white; text-decoration: none; font-weight: bold;">${buttonText}</span>`)}
                                </div>
                            </div>
                            <p style="margin: 8px 0 0 0; color: #6b7280; font-size: 12px; text-align: center;">Secure payment processing powered by Stripe and Wonderful</p>
                        </div>
                    `;

                    // Insert payment section before closing body tag or at the end
                    if (processedContent.includes("</body>")) {
                        processedContent = processedContent.replace(
                            "</body>",
                            paymentSection + "</body>",
                        );
                    } else if (processedContent.includes("</html>")) {
                        processedContent = processedContent.replace(
                            "</html>",
                            paymentSection + "</html>",
                        );
                    } else {
                        processedContent += paymentSection;
                    }
                }
            }

            const formData = new FormData();
            formData.append("to", emailData.to);
            formData.append("subject", processedSubject);
            formData.append("html", processedContent);
            if (emailData.cc) formData.append("cc", emailData.cc);
            if (emailData.bcc) formData.append("bcc", emailData.bcc);
            if (type) formData.append("emailType", type);

            // Add invoice ID when sending invoice emails to track sent status
            if (type === "invoice" && invoice?.id) {
                formData.append("invoiceId", invoice.id.toString());
            }

            // Generate proper filename based on type and available data
            let primaryFilename = `${type}-${id}.pdf`; // Fallback

            if (type === "invoice" && invoice) {
                // Use invoice number for invoice PDFs
                const invoiceNumber = invoice.invoiceNumber || `INV-${invoice.id}`;
                primaryFilename = `${invoiceNumber}.pdf`;
            } else if (type === "booking" && job) {
                // Use job prefix for booking PDFs
                const jobPrefix = job.prefix || `B${job.id}`;
                primaryFilename = `${jobPrefix}-booking-confirmation.pdf`;
            } else if (type === "quote" && job) {
                // Use job prefix for quote PDFs
                const jobPrefix = job.prefix || `Q${job.id}`;
                primaryFilename = `${jobPrefix}-quote.pdf`;
            }



            // Always attach the primary PDF (invoice, quote, or booking)
            formData.append(
                "attachments[0]",
                new File([blobToAttach], primaryFilename, {
                    type: "application/pdf",
                }),
            );


            const result = await sendEmailAction(formData);
            if (result.success) {
                toast.success(result.message);
                setEmailData({ to: "", cc: "", bcc: "", subject: "" });
                setEditorContent("<p></p>");
                setEditorKey((prev) => prev + 1);
                setShowEmailAsTag({ to: false, cc: false, bcc: false });
                setShowInput({ cc: false, bcc: false });

                try {
                    if (type === "quote") {
                        await updateJobStatus({ jobId: id as number, quoteStatus: "Open" });
                    }

                    // Invalidate queries after email sending to refresh stale data
                    if (type === "booking" && id) {
                        // Invalidate booking-related queries to ensure fresh data when returning to job page
                        queryClient.invalidateQueries({ queryKey: ["job", Number(id)] });
                        queryClient.invalidateQueries({ queryKey: ["jobs"] });
                        queryClient.invalidateQueries({ queryKey: ["bookings"] });
                        queryClient.invalidateQueries({ queryKey: ["bookingInvoiceSync", Number(id)] });
                        queryClient.invalidateQueries({ queryKey: ["invoices"] });
                        queryClient.invalidateQueries({ queryKey: ["customers"] });
                        queryClient.invalidateQueries({ queryKey: ["businesses"] });

                        // Small delay to ensure queries are invalidated before navigation
                        await new Promise(resolve => setTimeout(resolve, 100));
                    } else if (type === "quote" && id) {
                        // Invalidate quote-related queries
                        queryClient.invalidateQueries({ queryKey: ["job", Number(id)] });
                        queryClient.invalidateQueries({ queryKey: ["jobs"] });
                        queryClient.invalidateQueries({ queryKey: ["quotes"] });

                        // Small delay to ensure queries are invalidated before navigation
                        await new Promise(resolve => setTimeout(resolve, 100));
                    } else if (type === "invoice" && id) {
                        // Invalidate invoice-related queries
                        queryClient.invalidateQueries({ queryKey: ["invoice", Number(id)] });
                        queryClient.invalidateQueries({ queryKey: ["invoices"] });

                        // Small delay to ensure queries are invalidated before navigation
                        await new Promise(resolve => setTimeout(resolve, 100));
                    }

                    switch (type) {
                        case "quote":
                            router.push(`/tms/jobs/quotes/${id}?email=sent`);
                            break;
                        case "booking":
                            router.push(`/tms/jobs/bookings/${id}`);
                            break;
                        case "invoice":
                            router.push(`/tms/finance/invoices/${id}`);
                            break;
                        default:
                            router.push("/tms/dashboard");
                    }
                } catch (statusUpdateError) {
                    toast.error("Failed to update job status");
                    router.push(`/tms/jobs/quotes/${id}`);
                }
                setIsSending(false);
            } else {
                setIsSending(false);
                toast.error(result.message);
            }
        } catch (error) {
            toast.error("Failed to send email");
        } finally {
            setIsSending(false);
        }
    };

    // Validation
    if (!type || !id) {
        return (
            <div className="flex h-full items-center justify-center">
                <p className="text-lg text-red-500">
                    {!type
                        ? "Missing or invalid document type"
                        : "Missing or invalid document ID"}
                </p>
            </div>
        );
    }

    if (isLoading) {
        return (
            <div className="flex h-full items-center justify-center">
                <Loader2 className="text-destructive h-9 w-9 animate-spin" />
            </div>
        );
    }


    return (
        <div className="flex h-screen flex-col w-full max-w-full">
            <div className="flex flex-1 flex-col overflow-hidden border lg:flex-row max-w-full" style={{ paddingBottom: '80px' }}>
                <div className="flex flex-col overflow-hidden border-b p-4 lg:flex-1 lg:border-r lg:border-b-0 lg:p-6">
                    <div className="flex flex-col space-y-6 h-full">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between flex-shrink-0">
                            <div className="flex items-center gap-4">
                                <h1 className="text-2xl font-semibold">Send as Email</h1>
                            </div>
                            <EmailTemplateSelector
                                onTemplateSelect={handleTemplateSelect}
                                templates={(templatesData?.data || []).map((template) => ({
                                    ...template,
                                    editorContent: String(template.editorContent || ""),
                                }))}
                                isLoading={isLoadingTemplates}
                                searchValue={searchValue}
                                onSearchChange={setSearchValue}
                            />
                        </div>

                        <div className="flex-shrink-0">
                            <EmailFormFields
                                emailData={emailData}
                                showEmailAsTag={showEmailAsTag}
                                showInput={showInput}
                                validationErrors={validationErrors}
                                handleInputChange={handleInputChange}
                                handleKeyDown={handleKeyDown}
                                handleRemoveEmail={handleRemoveEmail}
                                setShowInput={setShowInput}
                            />
                        </div>

                        <div className="flex-1 min-h-0">
                            <div className="h-full email-editor-container">
                                <EditorTemplate
                                    key={editorKey}
                                    initialHtml={editorContent}
                                    onHtmlChange={setEditorContent}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="h-[50vh] overflow-hidden bg-white p-4 lg:h-auto lg:flex-1 lg:p-6 lg:max-w-[50vw]">
                    <PDFPreview
                        isGenerating={isGenerating}
                        pdfUrl={pdfUrl || null}
                        error={error}
                        getPDFUrl={async () => {
                            await getPDFUrl();
                        }}
                    />
                </div>
            </div>

            {/* Send Email Button - Sticky bottom bar */}
            <div className="fixed bottom-0 left-0 right-0 border-t bg-white p-4 lg:p-6 shadow-lg z-50">
                <div className="flex justify-center lg:justify-end items-center gap-3">
                    <BackToBookingButton
                        jobId={type === "booking" || type === "quote" ? Number(id) : undefined}
                        invoiceId={type === "invoice" ? Number(id) : undefined}
                        type={type}
                        variant="button"
                    />

                    <Button
                        onClick={handleSendEmail}
                        disabled={isSending || isGenerating}
                        size="lg"
                        className="w-full max-w-xs lg:w-auto bg-rose-500 hover:bg-rose-600 text-white font-semibold px-8 py-3 rounded-lg shadow-lg transition-all duration-200 hover:shadow-xl"
                    >
                        {isSending ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Sending Email...
                            </>
                        ) : (
                            "Send Email"
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function EmailPage() {
    return (
        <Suspense
            fallback={
                <div className="flex h-full items-center justify-center">
                    <Loader2 className="text-destructive h-9 w-9 animate-spin" />
                </div>
            }
        >
            <EmailPageContent />
        </Suspense>
    );
}
