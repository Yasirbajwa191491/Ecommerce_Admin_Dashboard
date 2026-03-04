import { ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { useCustomer, useIsAdmin } from "~/hooks";
import { useOperatorCurrencySign } from "~/hooks/queries/use-auth";
import { useBusiness } from "~/hooks/queries/use-businesses";
import { useConvertQuoteToBooking } from "~/hooks/queries/use-jobs";
import { BOOKING_STATUS } from "~/types";
import JobStatusBadge from "../../shared/JobStatusBadge";

export default function QuoteHeader({ form, showActionButtons = false }: { form: any, showActionButtons?: boolean }) {
    const { mutateAsync: convertQuoteToBooking, isPending: isConverting } = useConvertQuoteToBooking();

    const { data: customer, isLoading } = useCustomer(form?.watch("customerId"));
    const { data: business, isLoading: isLoadingBusiness } = useBusiness(customer?.businessId);


    const isCreditCustomer = business?.paymentTerms;

    const router = useRouter();

    const isAdmin = useIsAdmin();

    // Move hook call to top level
    const currencySign = useOperatorCurrencySign();

    // Dialog state control
    const [isConvertDialogOpen, setIsConvertDialogOpen] = useState(false);

    const handleConvertToBooking = async () => {
        try {

            // const status =
            //     isAdmin ? BOOKING_STATUS.PROVISIONAL :
            //         isCreditCustomer ? BOOKING_STATUS.CONFIRMED :
            //             BOOKING_STATUS.NEW;

            const status = isCreditCustomer
                ? BOOKING_STATUS.CONFIRMED
                : isAdmin
                    ? BOOKING_STATUS.PROVISIONAL
                    : BOOKING_STATUS.NEW;

            await convertQuoteToBooking({ jobId: form.getValues("id"), bookingStatus: status });
            router.push(`/tms/jobs/bookings/${form.getValues("id")}`);

            setIsConvertDialogOpen(false);
        } catch (error) {
        }
    };



    return (
        <article className="flex justify-between gap-4 w-full my-5">
            <div className="flex border border-[#E5E5E5] rounded-md">
                <span className="px-3 py-1.5 text-gray-800 text-sm font-semibold">
                    {form?.watch("prefix") ? `#${form?.watch("prefix")}` : "Quote"}
                </span>
                <JobStatusBadge jobType="Quote" status={form?.watch("quoteStatus") || "Missing Status"} />
            </div>
            <div className="flex gap-4">
                {showActionButtons && (
                    <div className="flex gap-4">


                        {form.watch("quoteStatus") != "Declined" && (
                            <AlertDialog open={isConvertDialogOpen} onOpenChange={setIsConvertDialogOpen}>
                                <AlertDialogTrigger asChild>
                                    <Button
                                        className="cursor-pointer bg-[#EF4444] flex items-center gap-2"
                                        disabled={isConverting || isLoading || isLoadingBusiness}
                                    >
                                        {isLoading || isLoadingBusiness ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Convert To Booking
                                            </>
                                        ) : (
                                            <>
                                                <ArrowRight className="w-4 h-4" />
                                                Convert To Booking
                                            </>
                                        )}
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Convert Quote to Booking</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Are you sure you want to convert this quote to a booking? The quote will be changed to "Booking".
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel disabled={isConverting}>Cancel</AlertDialogCancel>
                                        <Button
                                            disabled={isConverting}
                                            onClick={handleConvertToBooking}
                                            className="bg-[#EF4444] hover:bg-[#DC2626] cursor-pointer"
                                        >
                                            {isConverting ? "Converting..." : "Yes, Convert to Booking"}
                                        </Button>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        )}

                    </div>
                )}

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