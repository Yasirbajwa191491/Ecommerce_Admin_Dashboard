"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { createInvoiceSchema, updateInvoiceSchema } from "~/lib/validations/invoice";
import {
    checkInvoiceExistsForJob,
    createInvoice,
    deleteInvoice,
    getActiveCustomers,
    getInvoiceById,
    getInvoiceStats,
    getInvoicesForJob,
    getJobForInvoice,
    getPaginatedInvoices,
    softDeleteInvoice,
    updateInvoice,
    voidInvoice,
    type InvoiceQueryParams
} from "~/server/invoices";

// Query Keys
export const INVOICE_QUERY_KEYS = {
    invoices: (params?: Partial<InvoiceQueryParams>) => ["invoices", params] as const,
    invoice: (id: number) => ["invoice", id] as const,
    stats: ["invoices", "stats"] as const,
    activeCustomers: ["invoices", "active-customers"] as const,
    jobForInvoice: (jobId: number) => ["invoices", "job", jobId] as const,
    checkInvoiceForJob: (jobId: number) => ["invoices", "check-invoice", jobId] as const,
    invoicesForJob: (jobId: number) => ["invoices", "job", jobId, "invoices"] as const,
} as const;

// Types
type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
type UpdateInvoiceInput = z.infer<typeof updateInvoiceSchema>;

// Get Paginated Invoices
export function useInvoices(params: Partial<InvoiceQueryParams> = {}) {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.invoices(params),
        queryFn: async () => {
            try {
                const result = await getPaginatedInvoices(params);
                return result;
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('validation') ||
                    errorMessage.includes('not found')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    });
}

// Get Single Invoice by ID
export function useInvoice(invoiceId: number) {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.invoice(invoiceId),
        queryFn: async () => {
            try {
                const result = await getInvoiceById(invoiceId);
                return result;
            } catch (error) {
                throw error;
            }
        },
        enabled: !!invoiceId,
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        placeholderData: (previousData) => previousData, // Keep previous data during refetch to prevent flash
        retry: (failureCount, error) => {
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('not found')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
    });
}

// Get Active Customers
export function useActiveCustomers() {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.activeCustomers,
        queryFn: async () => {
            try {
                const result = await getActiveCustomers();
                return result;
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 60 * 2, // 2 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
        refetchOnWindowFocus: false,
    });
}

// Get Job for Invoice Creation
export function useJobForInvoice(jobId: number) {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.jobForInvoice(jobId),
        queryFn: async () => {
            try {
                const result = await getJobForInvoice(jobId);
                return result;
            } catch (error) {
                throw error;
            }
        },
        enabled: !!jobId,
        staleTime: 1000 * 60, // 1 minute
        gcTime: 1000 * 60 * 5, // 5 minutes
        refetchOnWindowFocus: false,
    });
}

// Create Invoice
export function useCreateInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (data: CreateInvoiceInput) => {
            try {
                const result = await createInvoice(data);
                return result;
            } catch (error) {
                throw error;
            }
        },
        onSuccess: (result) => {
            // Don't show toast here - let the calling component handle it

            // Invalidate and refetch invoices list
            queryClient.invalidateQueries({ queryKey: ["invoices"] });

            // If we have the invoice ID, set the cache for the single invoice
            if (result?.id) {
                queryClient.setQueryData(
                    INVOICE_QUERY_KEYS.invoice(result.id),
                    result
                );
            }
        },
        onError: (error) => {
            const errorMessage = error instanceof Error ? error.message : "Failed to create invoice";
            toast.error(errorMessage);
        },
    });
}

// Update Invoice
export function useUpdateInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ invoiceId, data }: { invoiceId: number; data: UpdateInvoiceInput }) => {
            try {
                const result = await updateInvoice(invoiceId, data);
                return result;
            } catch (error) {
                throw error;
            }
        },
        onSuccess: (result, { invoiceId }) => {
            // Don't show toast here - let the calling component handle it

            // Invalidate and refetch invoices list
            queryClient.invalidateQueries({ queryKey: ["invoices"] });

            // Invalidate the single invoice to refetch fresh data
            queryClient.invalidateQueries({ queryKey: INVOICE_QUERY_KEYS.invoice(invoiceId) });
        },
        onError: (error) => {
            const errorMessage = error instanceof Error ? error.message : "Failed to update invoice";
            toast.error(errorMessage);
        },
    });
}

// Soft Delete Invoice
export function useSoftDeleteInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (invoiceId: number) => {
            try {
                const result = await softDeleteInvoice(invoiceId);
                return result;
            } catch (error) {
                throw error;
            }
        },
        onSuccess: () => {
            toast.success("Invoice deleted successfully");

            // Invalidate and refetch invoices list
            queryClient.invalidateQueries({ queryKey: ["invoices"] });
        },
        onError: (error) => {
            const errorMessage = error instanceof Error ? error.message : "Failed to delete invoice";
            toast.error(errorMessage);
        },
    });
}

// Hard Delete Invoice
export function useDeleteInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (invoiceId: number) => {
            try {
                const result = await deleteInvoice(invoiceId);
                return result;
            } catch (error) {
                throw error;
            }
        },
        onSuccess: () => {
            toast.success("Invoice permanently deleted");

            // Invalidate and refetch invoices list
            queryClient.invalidateQueries({ queryKey: ["invoices"] });
        },
        onError: (error) => {
            const errorMessage = error instanceof Error ? error.message : "Failed to permanently delete invoice";
            toast.error(errorMessage);
        },
    });
}

// Void Invoice
export function useVoidInvoice() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (invoiceId: number) => {
            try {
                const result = await voidInvoice(invoiceId);
                return result;
            } catch (error) {
                throw error;
            }
        },
        onSuccess: (result, invoiceId) => {
            toast.success("Invoice voided successfully");

            // Invalidate and refetch invoices list
            queryClient.invalidateQueries({ queryKey: ["invoices"] });

            // Update the single invoice cache with voided status
            queryClient.setQueryData(
                INVOICE_QUERY_KEYS.invoice(invoiceId),
                result
            );
        },
        onError: (error) => {
            const errorMessage = error instanceof Error ? error.message : "Failed to void invoice";
            toast.error(errorMessage);
        },
    });
}

// Check if invoice exists for a job
export function useCheckInvoiceForJob(jobId: number) {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.checkInvoiceForJob(jobId),
        queryFn: async () => {
            try {
                const result = await checkInvoiceExistsForJob(jobId);
                return result;
            } catch (error) {
                throw error;
            }
        },
        enabled: !!jobId,
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('not found')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
    });
}

// Get Invoice Statistics
export function useInvoiceStats() {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.stats,
        queryFn: async () => {
            try {
                const result = await getInvoiceStats();
                return result;
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 60 * 2, // 2 minutes
        gcTime: 1000 * 60 * 10, // 10 minutes
        retry: (failureCount, error) => {
            if (error instanceof Error) {
                const errorMessage = error.message.toLowerCase();
                if (errorMessage.includes('unauthorized') ||
                    errorMessage.includes('validation') ||
                    errorMessage.includes('not found')) {
                    return false;
                }
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true,
    });
}

// Get invoices for a specific job
export function useInvoicesForJob(jobId: number) {
    return useQuery({
        queryKey: INVOICE_QUERY_KEYS.invoicesForJob(jobId),
        queryFn: async () => {
            try {
                const invoices = await getInvoicesForJob(jobId);
                return invoices;
            } catch (error) {
                console.error('Error fetching invoices for job:', error);
                throw error;
            }
        },
        enabled: !!jobId && jobId > 0,
        staleTime: 1000 * 30, // 30 seconds
        gcTime: 1000 * 60 * 5, // 5 minutes
        refetchOnWindowFocus: false,
    });
}

// Convenience hooks for filtered invoices
export function useUnpaidInvoices(params: Omit<Partial<InvoiceQueryParams>, 'status'> = {}) {
    return useInvoices({
        ...params,
        status: 'Unpaid'
    });
}

export function usePaidInvoices(params: Omit<Partial<InvoiceQueryParams>, 'status'> = {}) {
    return useInvoices({
        ...params,
        status: 'Paid'
    });
}

export function usePartPaidInvoices(params: Omit<Partial<InvoiceQueryParams>, 'status'> = {}) {
    return useInvoices({
        ...params,
        status: 'Part Paid'
    });
}

export function useVoidedInvoices(params: Omit<Partial<InvoiceQueryParams>, 'status'> = {}) {
    return useInvoices({
        ...params,
        status: 'Voided'
    });
}

export function useSingleInvoices(params: Omit<Partial<InvoiceQueryParams>, 'type'> = {}) {
    return useInvoices({
        ...params,
        type: 'Single'
    });
}

export function useBulkInvoices(params: Omit<Partial<InvoiceQueryParams>, 'type'> = {}) {
    return useInvoices({
        ...params,
        type: 'Bulk'
    });
} 