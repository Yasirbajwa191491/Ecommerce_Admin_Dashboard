import { cn } from "~/lib/utils";

type QuoteStatus = "New" | "Open" | "Declined";
type BookingStatus = "New" | "Provisional" | "Confirmed" | "Cancelled";

type Props = {
    jobType: "Quote" | "Booking";
    status: QuoteStatus | BookingStatus;
    className?: string;
};

const quoteStatusStyles: Record<QuoteStatus, string> = {
    New: "bg-green-500 text-white",
    Open: "bg-yellow-400 text-black",
    Declined: "bg-red-500 text-white",
};

const bookingStatusStyles: Record<BookingStatus, string> = {
    New: "bg-yellow-400 text-white border-l-4 border-purple-500",
    Provisional: "bg-orange-500 text-white",
    Confirmed: "bg-green-500 text-white",
    Cancelled: "bg-red-500 text-white",
};

export default function JobStatusBadge({ jobType, status, className }: Props) {
    const getStatusStyles = () => {

        if (jobType === "Quote") {
            return quoteStatusStyles[status as QuoteStatus];
        } else {
            return bookingStatusStyles[status as BookingStatus];
        }
    };

    return (
        <div
            className={cn(
                "inline-flex items-center px-3 py-1 rounded-r-md font-medium text-sm uppercase tracking-wide",
                getStatusStyles(),
                className
            )}
        >
            {status}
            {/* {getStatusStyles()} */}
        </div>
    );
} 