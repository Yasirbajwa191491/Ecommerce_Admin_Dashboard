import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useInvoice } from "~/hooks/queries/use-invoices";
import { useJob } from "~/hooks/queries/use-jobs";

interface BackToBookingButtonProps {
    /** Direct job ID if known */
    jobId?: number | null;
    /** Invoice ID - will lookup the job from invoice items */
    invoiceId?: number | null;
    /** Type of the current page */
    type?: "invoice" | "booking" | "quote";
    /** Custom label for the button */
    label?: string;
    /** Additional CSS classes */
    className?: string;
    /** Show as a back button with icon */
    variant?: "button" | "link";
}

export function BackToBookingButton({
    jobId,
    invoiceId,
    type = "booking",
    label,
    className = "",
    variant = "button"
}: BackToBookingButtonProps) {
    const router = useRouter();

    // If we have an invoice ID but no job ID, fetch the invoice to get the job ID
    const { data: invoiceData, isLoading: isLoadingInvoice } = useInvoice(
        invoiceId && !jobId ? invoiceId : 0
    );

    // Get the job ID from invoice items if needed
    const effectiveJobId = jobId || invoiceData?.items?.[0]?.jobId;

    // Fetch job data to get the type and title
    const { data: jobData, isLoading: isLoadingJob } = useJob(effectiveJobId || 0);

    // Loading state
    if ((isLoadingInvoice || isLoadingJob) && (invoiceId || effectiveJobId)) {
        return (
            <div className={`flex items-center gap-2 ${className}`}>
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-4 w-24" />
            </div>
        );
    }

    // No valid job ID found
    if (!effectiveJobId) {
        return null;
    }

    // Determine the page type from job data, fallback to URL type
    const jobType = jobData?.type?.toLowerCase() || type;
    const jobRef = jobData?.prefix || `${jobType === "quote" ? "Q" : "B"}${effectiveJobId}`;

    // Use generic "Back to Job" with job reference
    const defaultLabel = `Back to Job ${jobRef}`;
    const displayLabel = label || defaultLabel;

    // Ensure we navigate to the correct page based on the actual job type
    const navigationPath = jobType === "quote" ? "quotes" : "bookings";
    const href = `/tms/jobs/${navigationPath}/${effectiveJobId}`;

    if (variant === "link") {
        return (
            <Link
                href={href}
                className={`inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors ${className}`}
            >
                <ArrowLeftIcon className="h-4 w-4" />
                {displayLabel}
            </Link>
        );
    }

    return (
        <Button
            variant="outline"
            size="sm"
            asChild
            className={className}
        >
            <Link href={href}>
                <ArrowLeftIcon className="h-4 w-4 mr-2" />
                {displayLabel}
            </Link>
        </Button>
    );
}

/**
 * Hook to get back navigation info
 */
export function useBackToBooking(jobId?: number | null, invoiceId?: number | null) {
    const { data: invoiceData } = useInvoice(invoiceId && !jobId ? invoiceId : 0);
    const effectiveJobId = jobId || invoiceData?.items?.[0]?.jobId;
    const { data: jobData } = useJob(effectiveJobId || 0);

    const jobRef = jobData?.prefix || `${jobData?.type === "Quote" ? "Q" : "B"}${effectiveJobId}`;
    const jobType = jobData?.type?.toLowerCase() || "booking";

    return {
        jobId: effectiveJobId,
        jobData,
        backUrl: effectiveJobId
            ? `/tms/jobs/${jobType === "quote" ? "quotes" : "bookings"}/${effectiveJobId}`
            : null,
        label: `Back to Job ${jobRef}`
    };
} 