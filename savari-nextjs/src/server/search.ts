"use server";

import { and, eq, ilike, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "~/db/drizzle";
import { businesses } from "~/db/schema/business-schema";
import { customers } from "~/db/schema/customer-schema";
import { invoices } from "~/db/schema/invoice-schema";
import { jobs } from "~/db/schema/jobs-schema";
import { logSecurityEvent, withFailSafeArray } from "~/lib/utils/security-helpers";

const globalSearchSchema = z.object({
    query: z.string().min(1).max(100),
    limit: z.number().min(1).max(50).default(20),
});

export type GlobalSearchParams = z.infer<typeof globalSearchSchema>;

export interface SearchResult {
    id: string;
    type: "quote" | "booking" | "invoice";
    title: string;
    subtitle: string;
    reference: string;
    status: string;
    amount?: number;
    currency?: string;
    date: Date;
    customerName: string;
    businessName?: string;
    url: string;
}

export async function globalSearch(
    params: GlobalSearchParams
): Promise<SearchResult[]> {
    return withFailSafeArray(async (operatorId) => {
        logSecurityEvent("GLOBAL_SEARCH", { operatorId, query: params.query });

        const { query, limit } = globalSearchSchema.parse(params);
        const searchTerm = `%${query}%`;

        // Search in jobs (quotes and bookings)
        const jobResults = await db
            .select({
                id: jobs.id,
                type: jobs.type,
                prefix: jobs.prefix,
                quoteStatus: jobs.quoteStatus,
                bookingStatus: jobs.bookingStatus,
                totalPrice: jobs.totalPrice,
                jobDate: jobs.jobDate,
                createdAt: jobs.createdAt,
                customerFirstName: customers.firstName,
                customerLastName: customers.lastName,
                businessName: businesses.name,
                customerReference: jobs.customerReference,
                notes: jobs.notes,
            })
            .from(jobs)
            .innerJoin(customers, eq(customers.id, jobs.customerId))
            .leftJoin(businesses, eq(businesses.id, customers.businessId))
            .where(
                and(
                    eq(jobs.operatorId, operatorId),
                    or(
                        ilike(jobs.prefix, searchTerm),
                        ilike(jobs.customerReference, searchTerm),
                        ilike(customers.firstName, searchTerm),
                        ilike(customers.lastName, searchTerm),
                        ilike(customers.email, searchTerm),
                        ilike(customers.phone, searchTerm),
                        ilike(businesses.name, searchTerm),
                        ilike(jobs.notes, searchTerm),
                        sql`CONCAT(${customers.firstName}, ' ', ${customers.lastName}) ILIKE ${searchTerm}`
                    )
                )
            )
            .limit(Math.floor(limit * 0.7)); // Reserve 70% for jobs

        // Search in invoices
        const invoiceResults = await db
            .select({
                id: invoices.id,
                invoiceNumber: invoices.invoiceNumber,
                status: invoices.status,
                totalAmount: invoices.totalAmount,
                invoiceDate: invoices.invoiceDate,
                createdAt: invoices.createdAt,
                customerFirstName: customers.firstName,
                customerLastName: customers.lastName,
                businessName: businesses.name,
                purchaseOrderNumber: invoices.purchaseOrderNumber,
                notes: invoices.notes,
            })
            .from(invoices)
            .innerJoin(customers, eq(customers.id, invoices.customerId))
            .leftJoin(businesses, eq(businesses.id, customers.businessId))
            .where(
                and(
                    eq(invoices.operatorId, operatorId),
                    or(
                        ilike(invoices.invoiceNumber, searchTerm),
                        ilike(invoices.purchaseOrderNumber, searchTerm),
                        ilike(customers.firstName, searchTerm),
                        ilike(customers.lastName, searchTerm),
                        ilike(customers.email, searchTerm),
                        ilike(customers.phone, searchTerm),
                        ilike(businesses.name, searchTerm),
                        ilike(invoices.notes, searchTerm),
                        sql`CONCAT(${customers.firstName}, ' ', ${customers.lastName}) ILIKE ${searchTerm}`
                    )
                )
            )
            .limit(Math.floor(limit * 0.3)); // Reserve 30% for invoices

        // Transform job results
        const transformedJobs: SearchResult[] = jobResults.map((job) => {
            const customerName = `${job.customerFirstName} ${job.customerLastName}`.trim();
            const isQuote = job.type === "Quote";
            const status = isQuote ? job.quoteStatus : job.bookingStatus;

            return {
                id: `${job.type.toLowerCase()}-${job.id}`,
                type: job.type.toLowerCase() as "quote" | "booking",
                title: `${job.prefix} - ${customerName}`,
                subtitle: job.businessName || customerName,
                reference: job.prefix,
                status: status || "New",
                amount: Number(job.totalPrice),
                date: job.jobDate || job.createdAt,
                customerName,
                businessName: job.businessName || undefined,
                url: `/tms/jobs/${job.type.toLowerCase()}s/${job.id}`,
            };
        });

        // Transform invoice results
        const transformedInvoices: SearchResult[] = invoiceResults.map((invoice) => {
            const customerName = `${invoice.customerFirstName} ${invoice.customerLastName}`.trim();

            return {
                id: `invoice-${invoice.id}`,
                type: "invoice",
                title: `${invoice.invoiceNumber} - ${customerName}`,
                subtitle: invoice.businessName || customerName,
                reference: invoice.invoiceNumber,
                status: invoice.status,
                amount: Number(invoice.totalAmount),
                date: invoice.invoiceDate || invoice.createdAt,
                customerName,
                businessName: invoice.businessName || undefined,
                url: `/tms/finance/invoices/${invoice.id}`,
            };
        });

        // Combine and sort results by relevance and date
        const allResults = [...transformedJobs, ...transformedInvoices];

        // Sort by creation date (most recent first) and then by relevance
        allResults.sort((a, b) => {
            // Prioritize exact reference matches
            const aExactMatch = a.reference.toLowerCase().includes(query.toLowerCase());
            const bExactMatch = b.reference.toLowerCase().includes(query.toLowerCase());

            if (aExactMatch && !bExactMatch) return -1;
            if (!aExactMatch && bExactMatch) return 1;

            // Then sort by date
            return new Date(b.date).getTime() - new Date(a.date).getTime();
        });

        return allResults.slice(0, limit);
    });
} 