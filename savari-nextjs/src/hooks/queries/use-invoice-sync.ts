import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

// Hook to check booking invoice sync status
export function useBookingInvoiceSync(jobId: number, currentTotal?: number) {
    return useQuery({
        queryKey: ["bookingInvoiceSync", jobId, currentTotal],
        queryFn: async () => {
            const params = new URLSearchParams({ jobId: jobId.toString() });
            if (currentTotal !== undefined) {
                params.set('currentTotal', currentTotal.toString());
            }

            const response = await fetch(`/api/booking-invoice-sync?${params.toString()}`);
            if (!response.ok) {
                throw new Error('Failed to fetch sync status');
            }

            const result = await response.json();
            return result;
        },
        staleTime: 1000, // 1 second
        enabled: !!jobId,
        refetchOnWindowFocus: false,
    });
}

// Hook to void and recreate invoice
export function useVoidAndRecreateInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ jobId, oldInvoiceId }: { jobId: number; oldInvoiceId: number }) => {
            const response = await fetch("/api/void-and-recreate-invoice", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jobId, oldInvoiceId }),
            });

            if (!response.ok) {
                throw new Error("Failed to void and recreate invoice");
            }

            const result = await response.json();

            // Check if the business logic succeeded
            if (!result.success) {
                throw new Error(result.error || "Failed to void and recreate invoice");
            }

            return result;
        },
        onSuccess: (_, { jobId }) => {
            // Invalidate related queries
            queryClient.invalidateQueries({ queryKey: ["bookingInvoiceSync", jobId] });
            queryClient.invalidateQueries({ queryKey: ["invoices"] });
            queryClient.invalidateQueries({ queryKey: ["job", jobId] });
        },
    });
}

// Hook to create additional invoice
export function useCreateAdditionalInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ jobId, originalInvoiceId }: { jobId: number; originalInvoiceId: number }) => {
            const response = await fetch("/api/create-additional-invoice", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jobId, originalInvoiceId }),
            });

            if (!response.ok) {
                throw new Error("Failed to create additional invoice");
            }

            const result = await response.json();

            // Check if the business logic succeeded
            if (!result.success) {
                throw new Error(result.error || "Failed to create additional invoice");
            }

            return result;
        },
        onSuccess: (_, { jobId }) => {
            // Invalidate related queries
            queryClient.invalidateQueries({ queryKey: ["bookingInvoiceSync", jobId] });
            queryClient.invalidateQueries({ queryKey: ["invoices"] });
            queryClient.invalidateQueries({ queryKey: ["job", jobId] });
        },
    });
} 