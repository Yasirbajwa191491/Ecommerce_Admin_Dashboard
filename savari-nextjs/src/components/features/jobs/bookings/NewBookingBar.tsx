import { AlertCircleIcon, CheckCircleIcon, ClockIcon, LoaderIcon, XCircleIcon } from "lucide-react";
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
import { useBusiness } from "~/hooks/queries/use-businesses";
import { useUpdateJobStatus } from "~/hooks/queries/use-jobs";

interface NewBookingBarProps {
    form: any;
    onDecline: () => void;
    isUpdatingStatus?: boolean;
}

export default function NewBookingBar({ form, onDecline, isUpdatingStatus }: NewBookingBarProps) {
    const { mutateAsync: updateJobStatus, isPending: isUpdating } = useUpdateJobStatus();

    const { data: customer, isLoading } = useCustomer(form?.watch("customerId"));
    const { data: business, isLoading: isLoadingBusiness } = useBusiness(customer?.businessId);

    const isAdmin = useIsAdmin();

    const isCreditCustomer = business?.paymentTerms;
    const hasGroupedInvoice = business?.groupedInvoice;

    // Dialog state control
    const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
    const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

    const handleConfirm = async () => {
        try {
            // Check if customer has grouped invoice enabled (credit + grouped invoice)
            const status = (isCreditCustomer && hasGroupedInvoice) ? "Confirmed" : "Provisional";
            await updateJobStatus({ jobId: form.getValues("id"), bookingStatus: status });
            form.setValue("bookingStatus", status);
            setIsConfirmDialogOpen(false);
        } catch (error) {
        }
    };

    const handleCancel = async () => {
        try {
            await updateJobStatus({ jobId: form.getValues("id"), bookingStatus: "Cancelled" });
            form.setValue("bookingStatus", "Cancelled");
            setIsCancelDialogOpen(false);
        } catch (error) {
        }
    };

    const bookingStatus = form.watch("bookingStatus");

    // Get status-specific styling and content
    const getStatusConfig = () => {
        switch (bookingStatus) {
            case "New":
                return {
                    bgGradient: "bg-gradient-to-r from-amber-500 to-orange-500",
                    icon: <ClockIcon className="h-5 w-5" />,
                    title: "New Booking Request",
                    message: "This booking is waiting for your action.",
                    textColor: "text-white",
                    showActions: true
                };
            case "Confirmed":
                return {
                    bgGradient: "bg-gradient-to-r from-green-500 to-emerald-500",
                    icon: <CheckCircleIcon className="h-5 w-5" />,
                    title: "Booking Confirmed",
                    message: "This booking has been confirmed and is ready for service.",
                    textColor: "text-white",
                    showActions: false
                };
            case "Cancelled":
                return {
                    bgGradient: "bg-gradient-to-r from-red-500 to-rose-500",
                    icon: <XCircleIcon className="h-5 w-5" />,
                    title: "Booking Cancelled",
                    message: "This booking has been cancelled.",
                    textColor: "text-white",
                    showActions: false
                };
            default:
                return {
                    bgGradient: "bg-gradient-to-r from-blue-500 to-indigo-500",
                    icon: <AlertCircleIcon className="h-5 w-5" />,
                    title: "Booking In Progress",
                    message: "This booking is being processed.",
                    textColor: "text-white",
                    showActions: true
                };
        }
    };

    const statusConfig = getStatusConfig();

    return (
        <div className="mx-4 mb-4">
            <div className={`${statusConfig.bgGradient} rounded-xl shadow-lg border border-white/20`}>
                <div className="p-4">
                    <div className="flex items-center justify-between">
                        {/* Left side - Status info */}
                        <div className="flex items-center gap-4">
                            <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                                {statusConfig.icon}
                            </div>
                            <div>
                                <h3 className={`text-lg font-bold ${statusConfig.textColor}`}>
                                    {statusConfig.title}
                                </h3>
                                <p className={`text-sm ${statusConfig.textColor} opacity-90`}>
                                    {statusConfig.message}
                                </p>
                            </div>
                        </div>

                        {/* Right side - Action buttons */}
                        {statusConfig.showActions && (
                            <div className="flex items-center gap-3">
                                {/* Decline Button */}
                                {(bookingStatus === "New" || bookingStatus === "Provisional" || bookingStatus === "Confirmed") && (
                                    <Button
                                        variant="outline"
                                        onClick={onDecline}
                                        disabled={isUpdating}
                                        className="bg-white/10 border-white/30 text-white hover:bg-white/20 hover:border-white/50 backdrop-blur-sm transition-all duration-200"
                                    >
                                        {isUpdating ? (
                                            <>
                                                <LoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                                                Processing...
                                            </>
                                        ) : (
                                            <>
                                                <XCircleIcon className="h-4 w-4 mr-2" />
                                                Decline
                                            </>
                                        )}
                                    </Button>
                                )}

                                {/* Accept Button - Only for New bookings */}
                                {bookingStatus === "New" && (
                                    <AlertDialog open={isConfirmDialogOpen} onOpenChange={setIsConfirmDialogOpen}>
                                        <AlertDialogTrigger asChild>
                                            <Button
                                                disabled={isUpdating}
                                                className="bg-green-600 hover:bg-green-700 text-white shadow-lg border-0 font-semibold px-6 py-2 transition-all duration-200 hover:shadow-xl hover:scale-105"
                                            >
                                                {isUpdating ? (
                                                    <>
                                                        <LoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                                                        Processing...
                                                    </>
                                                ) : (
                                                    <>
                                                        <CheckCircleIcon className="h-4 w-4 mr-2" />
                                                        Accept Booking
                                                    </>
                                                )}
                                            </Button>
                                        </AlertDialogTrigger>
                                        <AlertDialogContent className="max-w-md">
                                            <AlertDialogHeader>
                                                <AlertDialogTitle className="flex items-center gap-2">
                                                    <CheckCircleIcon className="h-5 w-5 text-green-600" />
                                                    Accept Booking Request
                                                </AlertDialogTitle>
                                                <AlertDialogDescription className="text-gray-600">
                                                    {isCreditCustomer && hasGroupedInvoice
                                                        ? "This will permanently confirm the booking for a credit customer with grouped invoicing. The customer will be notified immediately."
                                                        : "This will accept the booking as provisional. An invoice will need to be created before the booking can be confirmed."}
                                                </AlertDialogDescription>
                                            </AlertDialogHeader>
                                            <AlertDialogFooter>
                                                <AlertDialogCancel
                                                    disabled={isUpdating}
                                                    className="hover:bg-gray-100"
                                                >
                                                    Cancel
                                                </AlertDialogCancel>
                                                <Button
                                                    disabled={isUpdating}
                                                    onClick={handleConfirm}
                                                    className="bg-green-600 hover:bg-green-700 text-white font-semibold"
                                                >
                                                    {isUpdating ? (
                                                        <>
                                                            <LoaderIcon className="h-4 w-4 mr-2 animate-spin" />
                                                            Processing...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CheckCircleIcon className="h-4 w-4 mr-2" />
                                                            {(isCreditCustomer && hasGroupedInvoice) ? "Confirm Booking" : "Accept Booking"}
                                                        </>
                                                    )}
                                                </Button>
                                            </AlertDialogFooter>
                                        </AlertDialogContent>
                                    </AlertDialog>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}