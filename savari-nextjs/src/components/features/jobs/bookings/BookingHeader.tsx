import { FileTextIcon, PlusIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "~/components/ui/button";
import { Skeleton } from "~/components/ui/skeleton";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useCheckInvoiceForJob } from "~/hooks/queries/use-invoices";
import JobStatusBadge from "../shared/JobStatusBadge";

export default function BookingHeader({ form }: { form: any }) {
    const currencySign = useOperatorCurrencySign();
    const router = useRouter();
    const jobId = form?.watch("id");
    const [invoiceExists, setInvoiceExists] = useState(false);
    const [invoiceId, setInvoiceId] = useState<number | null>(null);
    const [dataLoaded, setDataLoaded] = useState(false);

    // Check if invoice exists for this specific booking
    const { data: invoiceData, isLoading } = useCheckInvoiceForJob(jobId);

    useEffect(() => {
        // Only process data when it's not loading
        if (isLoading) {
            setDataLoaded(false);
            return;
        }

        // Check the response from the invoice check
        if (invoiceData) {
            setInvoiceExists(invoiceData.exists);
            setInvoiceId(invoiceData.invoiceId || null);
        } else {
            setInvoiceExists(false);
            setInvoiceId(null);
        }

        // Mark data as loaded after processing
        setDataLoaded(true);
    }, [invoiceData, isLoading]);

    const handleCreateInvoice = () => {
        router.push(`/tms/finance/invoices/create?jobId=${jobId}`);
    };

    const handleViewInvoice = () => {
        router.push(`/tms/finance/invoices/${invoiceId}`);
    };

    return (
        <article className="flex justify-between gap-4 w-full mt-8">
            <div className="flex border border-[#E5E5E5] rounded-md">
                <span className="px-3 py-1.5 text-gray-800 text-sm font-medium">
                    #{form?.watch("prefix") ? form?.watch("prefix") : "Booking"}
                </span>
                <JobStatusBadge jobType="Booking" status={form?.watch("bookingStatus") || "Missing Status"} />
            </div>
            <div className="flex gap-4">
                {isLoading && (
                    <div>
                        <Skeleton className="h-9 w-32" />
                    </div>
                )}
                {
                    dataLoaded &&
                    (form.watch("bookingStatus") === "Confirmed" || form.watch("bookingStatus") === "Provisional") &&
                    !invoiceExists && (
                        <div>
                            <Button variant="ghost" className="cursor-pointer bg-white text-black-600  border border-black" onClick={handleCreateInvoice}>
                                <PlusIcon className="w-4 h-4" />
                                Create Invoice
                            </Button>
                        </div>
                    )
                }
                {
                    dataLoaded &&
                    invoiceExists && invoiceId && (
                        <div>
                            <Button variant="ghost" className="cursor-pointer bg-white text-black-600  border border-black" onClick={handleViewInvoice}>
                                <FileTextIcon className="w-4 h-4" />
                                View Invoice
                            </Button>
                        </div>
                    )
                }
                <div className="flex border border-[#E5E5E5] rounded-md">
                    <span className="px-3 py-1.5 bg-[#EF4444] text-white rounded-l-md text-sm font-medium">
                        {currencySign} {form?.watch("totalPrice") || 0}
                    </span>
                    <span className="px-3 py-1.5 text-gray-800 text-sm font-medium">Total</span>
                </div>
            </div>
        </article>
    );
}