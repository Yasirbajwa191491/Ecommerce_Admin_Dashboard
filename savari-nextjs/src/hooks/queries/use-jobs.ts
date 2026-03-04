"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { z } from 'zod'
import { getJobsSchema, type CreateJobInput, type TransformedJob } from "~/lib/validations/jobs"
import type { TransformedJourney } from "~/lib/validations/journeys"
import { convertQuoteToBooking, createJob, getAllJourneys, getJobById, getJobs, updateJob, updateJobStatus } from "~/server/jobs"
import type { BookingStatus } from "~/types"

// ✅ Add Job
export function useAddJob() {
    return useMutation({
        mutationFn: async (data: CreateJobInput) => {
            const result = await createJob(data)

            // If the server returned an error, throw it so the caller can handle it
            if (!result.success) {
                throw new Error(result.error || "Failed to create job")
            }

            return result
        },
        onSuccess: (result) => {
            // Only show success toast here since errors are thrown in mutationFn
            // toast.success("Job created successfully")
        },
        onError: (error) => {
            // The error message from backend is now preserved
            // toast.error(error.message || "Failed to create job")
        },
    })
}

// ✅ Update Job
export function useUpdateJob() {
    return useMutation({
        mutationFn: async ({ jobId, data }: { jobId: number; data: CreateJobInput }) => {
            const result = await updateJob(jobId, data)

            // If the server returned an error, throw it so the caller can handle it
            if (!result.success) {
                throw new Error(result.error || "Failed to update job")
            }

            return result
        },
        onSuccess: (result) => {
            // toast.success("Job updated successfully")
        },
        onError: (error) => {
            // toast.error(error.message || "Failed to update job")
        },
    })
}

export type JobStatus = "New" | "Open" | "Declined"


export type GetJobsParams = z.infer<typeof getJobsSchema> & {
    status?: JobStatus;
    type?: "Quote" | "Booking";
};

const QUERY_KEYS = {
    jobsWithParams: (params?: Partial<GetJobsParams>) => ['jobs', params],
    job: (id: number) => ['job', id],
    allJourneys: ['all-journeys']
}

export function useJobs(params: Partial<GetJobsParams> = {}) {
    return useQuery({
        queryKey: QUERY_KEYS.jobsWithParams(params),
        queryFn: async () => {
            try {
                const result = await getJobs(params)
                if (!result.success) {
                    throw new Error(result.error || "Failed to fetch jobs")
                }
                return result.data
            } catch (error) {
                throw error
            }
        },
        staleTime: 1000 * 30,
        gcTime: 1000 * 60 * 5,
        retry: (failureCount, error) => {
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true
    })
}

// ✅ Get Single Job by ID
export function useJob(jobId: number) {
    return useQuery({
        queryKey: QUERY_KEYS.job(jobId),
        queryFn: async (): Promise<TransformedJob> => {
            try {
                const result = await getJobById(jobId)
                if (!result || !result.success) {
                    throw new Error(result?.error || "Failed to fetch job")
                }
                if (!result.data) {
                    throw new Error("Job data not found")
                }
                return result.data
            } catch (error) {
                throw error
            }
        },
        enabled: !!jobId, // Only run query if jobId is provided
        staleTime: 1000 * 30,
        gcTime: 1000 * 60 * 5,
        retry: (failureCount, error) => {
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication') ||
                error.message.includes('not found')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true
    })
}

export function useQuotes(params: Omit<Partial<GetJobsParams>, 'type'> = {}) {
    return useJobs({
        ...params,
        type: "Quote"
    })
}

export function useBookings(params: Omit<Partial<GetJobsParams>, 'type'> = {}) {
    return useJobs({
        ...params,
        type: "Booking"
    })
}

// ✅ Update Job Status
export function useUpdateJobStatus() {
    return useMutation({
        mutationFn: async ({ jobId, quoteStatus, bookingStatus }: {
            jobId: number;
            quoteStatus?: string;
            bookingStatus?: string;
        }) => {
            const result = await updateJobStatus(jobId, quoteStatus, bookingStatus)

            if (!result.success) {
                throw new Error(result.error || "Failed to update job status")
            }

            return result
        },
        onSuccess: (result) => {
            // toast.success("Job status updated successfully")
        },
        onError: (error) => {
            // toast.error(error.message || "Failed to update job status")
        },
    })
}

// ✅ Convert Quote to Booking
export function useConvertQuoteToBooking() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: async ({ jobId, bookingStatus }: { jobId: number; bookingStatus: BookingStatus }) => {
            const result = await convertQuoteToBooking(jobId, bookingStatus)

            if (!result.success) {
                throw new Error(result.error || "Failed to convert quote to booking")
            }

            return result
        },
        onSuccess: (result, { jobId }) => {
            // Remove the exact query from cache to force complete refetch
            queryClient.removeQueries({
                queryKey: QUERY_KEYS.job(jobId),
                exact: true
            });

            // Also invalidate the jobs list query
            queryClient.invalidateQueries({
                queryKey: QUERY_KEYS.jobsWithParams()
            });

            // CRITICAL: Also invalidate invoice-related queries for this job
            // This ensures invoice creation page sees updated booking status
            queryClient.invalidateQueries({
                queryKey: ["invoices", "job", jobId]
            });

            // toast.success("Quote converted to booking successfully");
        },
        onError: (error) => {
            // toast.error(error.message || "Failed to convert quote to booking")
        },
    })
}

// ✅ Get Quote by ID (alias for useJob)
export function useQuoteById(jobId: string) {
    return useJob(parseInt(jobId))
}

// ✅ Get Booking by ID (alias for useJob)  
export function useBookingById(jobId: string) {
    return useJob(parseInt(jobId))
}



export function useAllJourneys() {
    return useQuery({
        queryKey: QUERY_KEYS.allJourneys,
        queryFn: async (): Promise<TransformedJourney[]> => {
            try {
                const result = await getAllJourneys()
                if (!result || !result.success) {
                    throw new Error(result?.error || "Failed to fetch journeys")
                }
                if (!result.data) {
                    throw new Error("Journeys data not found")
                }
                return result.data
            } catch (error) {
                throw error
            }
        },
        staleTime: 1000 * 30,
        gcTime: 1000 * 60 * 5,
        retry: (failureCount, error) => {
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication') ||
                error.message.includes('not found')) {
                return false
            }
            return failureCount < 2
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true
    })
}

// ✅ Get Quote Statistics
export function useQuoteStats() {
    return useQuery({
        queryKey: ['quote-stats'],
        queryFn: async () => {
            try {
                const { getQuoteStats } = await import('~/server/jobs');
                const result = await getQuoteStats();
                if (!result.success) {
                    throw new Error(result.error || "Failed to fetch quote statistics");
                }
                return result.data;
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 60, // 1 minute
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication')) {
                return false;
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true
    });
}

// ✅ Get Conversion Rate Statistics (ALL quotes and bookings)
export function useConversionStats() {
    return useQuery({
        queryKey: ['conversion-stats'],
        queryFn: async () => {
            try {
                const { getConversionRateStats } = await import('~/server/jobs');
                const result = await getConversionRateStats();
                if (!result.success) {
                    throw new Error(result.error || "Failed to fetch conversion statistics");
                }
                return result.data;
            } catch (error) {
                throw error;
            }
        },
        staleTime: 1000 * 60 * 2, // 2 minutes (longer since this fetches all data)
        gcTime: 1000 * 60 * 10, // 10 minutes
        retry: (failureCount, error) => {
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication')) {
                return false;
            }
            return failureCount < 2;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: true
    });
}

// ✅ Get Job Status Counts for Sidebar
export function useJobStatusCounts() {
    return useQuery({
        queryKey: ['job-status-counts'],
        queryFn: async () => {
            try {
                const { getJobStatusCounts } = await import('~/server/jobs');
                const result = await getJobStatusCounts();
                if (!result.success) {
                    throw new Error(result.error || "Failed to fetch job status counts");
                }
                return result.data;
            } catch (error) {
                // Silently return default counts if auth fails to prevent interfering with main app
                if (error instanceof Error && (
                    error.message.includes('Authentication') ||
                    error.message.includes('operator') ||
                    error.message.includes('Unauthorized'))) {
                    return { newQuotes: 0, newBookings: 0 };
                }
                throw error;
            }
        },
        staleTime: 1000 * 60, // 1 minute (increased from 30 seconds)
        gcTime: 1000 * 60 * 5, // 5 minutes
        retry: (failureCount, error) => {
            // Don't retry on authentication errors to prevent cascade failures
            if (error.message.includes('validation') ||
                error.message.includes('required') ||
                error.message.includes('Authentication') ||
                error.message.includes('operator') ||
                error.message.includes('Unauthorized')) {
                return false;
            }
            // Only retry once for other errors
            return failureCount < 1;
        },
        refetchOnWindowFocus: false,
        refetchOnMount: false, // Changed to false to reduce initial load pressure
        // Make this query completely optional and non-blocking
        enabled: true,
        // Add timeout to prevent hanging
        networkMode: 'always',
        retryDelay: 2000, // 2 second delay between retries
    });
}