import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { recheckBookingStatus } from "~/server/booking-status";

interface RecheckBookingStatusInput {
    jobId: number;
}

export function useRecheckBookingStatus() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ jobId }: RecheckBookingStatusInput) => {
            const result = await recheckBookingStatus(jobId);

            if (!result.success) {
                throw new Error(result.error || 'Failed to recheck booking status');
            }

            return result;
        },
        onSuccess: (result) => {
            if (result.updated) {
                toast.success(`Booking status updated to ${result.newStatus}`, {
                    description: "Status was corrected based on current invoice and payment information."
                });

                // Invalidate related queries to refresh the UI
                queryClient.invalidateQueries({ queryKey: ['jobs'] });
                queryClient.invalidateQueries({ queryKey: ['bookings'] });
                // Note: jobId is not available in result, but job queries will be refreshed via the above
                queryClient.invalidateQueries({ queryKey: ['job'] });
            }
        },
        onError: (error) => {
            console.error('Failed to recheck booking status:', error);
            toast.error('Failed to recheck booking status', {
                description: error.message
            });
        },
    });
} 