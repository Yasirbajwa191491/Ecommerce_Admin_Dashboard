"use server";

import { z } from "zod";

const resendDomainSchema = z.object({
    id: z.string(),
    name: z.string(), // The API uses 'name' instead of 'domain'
    status: z.enum(["not_started", "pending", "verified", "failed"]),
    created_at: z.string(),
    region: z.string().optional(),
});

const resendDomainsResponseSchema = z.object({
    data: z.array(resendDomainSchema),
}).passthrough(); // Allow additional fields

export interface DomainVerificationResult {
    isVerified: boolean;
    status: "not_started" | "pending" | "verified" | "failed";
    error?: string;
}

export async function verifyDomainWithResend(domain: string): Promise<DomainVerificationResult> {
    try {
        const apiKey = process.env.RESEND_API_KEY;
        if (!apiKey) {
            throw new Error("RESEND_API_KEY is not configured");
        }

        // Clean the domain (remove protocol if present)
        const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');

        const response = await fetch(`https://api.resend.com/domains`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Resend API error: ${response.status} - ${errorText}`);
        }

        const data = await response.json();

        // Try to parse with schema, but fallback to manual parsing if it fails
        let parsedData;
        try {
            parsedData = resendDomainsResponseSchema.parse(data);
        } catch (parseError) {
            // Fallback: manually parse the response
            if (data && Array.isArray(data.data)) {
                parsedData = { data: data.data };
            } else {
                throw new Error("Invalid API response structure");
            }
        }

        // Find the domain in the list
        const domainRecord = parsedData.data.find((d: any) => d.name && d.name === cleanDomain);

        if (!domainRecord) {
            return {
                isVerified: false,
                status: "not_started",
                error: "Domain not found in Resend account"
            };
        }

        const isVerified = domainRecord.status === "verified";

        return {
            isVerified: isVerified,
            status: domainRecord.status,
        };

    } catch (error) {
        return {
            isVerified: false,
            status: "failed",
            error: error instanceof Error ? error.message : "Unknown error occurred"
        };
    }
}

