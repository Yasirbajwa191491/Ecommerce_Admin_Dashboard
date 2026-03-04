// @ts-nocheck
"use server";
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { randomUUID } from "crypto";
import { parse } from "csv-parse/sync";
import { and, desc, eq, inArray, isNull, or } from "drizzle-orm";
import fs, { mkdir, writeFile } from "fs/promises";
import { revalidatePath } from "next/cache";
import path from "path";
import * as XLSX from "xlsx";
import { db } from "~/db/drizzle";
import type { NewCustomerImportJob } from "~/db/schema/customer-import-job-schema";
import { customerImportJobs } from "~/db/schema/customer-import-job-schema";
import { customers } from "~/db/schema/customer-schema";
import { addresses, generateJobPrefix, jobs, journeys, movements, vias } from "~/db/schema/jobs-schema";
import { source as sourceTable } from "~/db/schema/source-schema";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// Directory where raw import files are saved. Vercel fs is read-only except /tmp
const IMPORT_DIR = process.env.NODE_ENV === "production" ? "/tmp/imports" : path.join(process.cwd(), "public/documents/imports");

// batch size for progress updates
const BATCH_SIZE = 100;

/**
 * Queue a customer import job.
 * Expects FormData with keys "operatorId" (string) and "file" (File).
 * Saves the uploaded file, inserts a queued job row and revalidates the admin import page.
 */
export async function queueCustomerImport(_: any, formData: FormData) {
    const file = formData.get("file") as File | null;
    const operatorId = formData.get("operatorId") as string | null;

    if (!file || !operatorId) {
        throw new Error("Missing file or operatorId");
    }

    const currentUser = await getUserSessionOrThrow();

    // Ensure directory exists
    await mkdir(IMPORT_DIR, { recursive: true });

    const jobId = randomUUID();
    const ext = path.extname(file.name);
    const storedFileName = `${jobId}${ext}`;
    const storedPath = path.join(IMPORT_DIR, storedFileName);

    const arrayBuffer = await file.arrayBuffer();
    await writeFile(storedPath, Buffer.from(arrayBuffer));

    const newJob: NewCustomerImportJob = {
        id: jobId,
        operatorId,
        userId: currentUser.id,
        originalFileName: file.name,
        filePath: process.env.NODE_ENV === "production" ? storedPath : `documents/imports/${storedFileName}`,
        status: "queued",
        dataType: "customer",
    };

    await db.insert(customerImportJobs).values(newJob);

    // Re-validate to show new job in UI
    revalidatePath("/admin/import");

    if (process.env.NODE_ENV === "production") {
        await processCustomerImportJob(jobId);
    } else {
        void processCustomerImportJob(jobId);
    }

    return { success: true, jobId };
}

async function processCustomerImportJob(jobId: string) {
    // Mark job as processing
    await db.update(customerImportJobs).set({ status: "processing" }).where(eq(customerImportJobs.id, jobId));

    // Fetch job row
    const [job] = await db.select().from(customerImportJobs).where(eq(customerImportJobs.id, jobId));
    if (!job) return;

    try {
        const absolutePath = path.isAbsolute(job.filePath) ? job.filePath : path.join(process.cwd(), "public", job.filePath);
        let rows: Record<string, any>[] = [];

        if (absolutePath.endsWith(".csv")) {
            const csvContent = await fs.readFile(absolutePath, "utf-8");
            rows = parse(csvContent, { columns: true, skip_empty_lines: true, trim: true });
        } else {
            const workbook = XLSX.readFile(absolutePath);
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });
        }

        // store totalRows immediately
        await db.update(customerImportJobs).set({ totalRows: rows.length }).where(eq(customerImportJobs.id, jobId));

        let success = 0;
        let failed = 0;
        const errorLog: { row: number; error: string }[] = [];

        for (let i = 0; i < rows.length; i++) {
            const r = rows[i] as Record<string, any>;
            try {
                // required fields
                if (!r.first_name || !r.email) {
                    throw new Error("first_name and email required");
                }

                // duplicate check (email/phone)
                // @ts-ignore – dynamic import row fields not typed
                const duplicateCondition = r.phone && String(r.phone).trim() !== ""
                    ? or(
                        eq(customers.email, r.email as string),
                        eq(customers.phone, r.phone as string)
                    )
                    : eq(customers.email, r.email as string);

                const duplicate = await db
                    .select({ id: customers.id })
                    .from(customers)
                    .where(
                        and(
                            eq(customers.operatorId, r.operator_id || job.operatorId),
                            isNull(customers.deletedAt),
                            duplicateCondition
                        )
                    )
                    .limit(1);
                if (duplicate.length) {
                    throw new Error("Duplicate email/phone");
                }

                await db.insert(customers).values({
                    id: randomUUID(),
                    operatorId: r.operator_id || job.operatorId,
                    firstName: r.first_name,
                    lastName: r.last_name,
                    email: r.email,
                    phone: r.phone,
                    addressLine1: r.address_line1,
                    city: r.city,
                    postcode: r.postcode,
                    country: r.country,
                    notes: r.notes,
                    status: true,
                    createdBy: job.userId,
                    updatedBy: job.userId,
                });
                success++;
            } catch (err) {
                failed++;
                if (errorLog.length < 1000) {
                    errorLog.push({ row: i + 1, error: (err as Error).message });
                }
            }

            const processed = success + failed;
            if (processed % BATCH_SIZE === 0) {
                await db.update(customerImportJobs).set({ processedRows: processed, successCount: success, failureCount: failed, updatedAt: new Date() }).where(eq(customerImportJobs.id, jobId));
            }
        }

        await db.update(customerImportJobs).set({
            status: "completed",
            totalRows: rows.length,
            processedRows: rows.length,
            successCount: success,
            failureCount: failed,
            errorLog: errorLog.length ? JSON.stringify(errorLog) : null,
            completedAt: new Date(),
        }).where(eq(customerImportJobs.id, jobId));

    } catch (err) {
        await db.update(customerImportJobs).set({ status: "failed", errorLog: (err as Error).message }).where(eq(customerImportJobs.id, jobId));
    }
}

/**
 * Queue a jobs import job.
 * Expects FormData with keys "operatorId" (string) and "file" (File).
 * Uses the same customerImportJobs table for tracking progress.
 */
export async function queueJobImport(_: any, formData: FormData) {
    const file = formData.get("file") as File | null;
    const operatorId = formData.get("operatorId") as string | null;
    const viasFile = formData.get("viasFile") as File | null;

    if (!file || !operatorId) {
        throw new Error("Missing file or operatorId");
    }

    const currentUser = await getUserSessionOrThrow();

    // Ensure directory exists
    await mkdir(IMPORT_DIR, { recursive: true });

    const jobId = randomUUID();
    const ext = path.extname(file.name);
    const storedFileName = `${jobId}${ext}`;
    const storedPath = path.join(IMPORT_DIR, storedFileName);

    const arrayBuffer = await file.arrayBuffer();
    await writeFile(storedPath, Buffer.from(arrayBuffer));

    let viasFilePath: string | null = null;
    if (viasFile) {
        const viasExt = path.extname(viasFile.name);
        const viasStoredName = `${jobId}_vias${viasExt}`;
        const viasStoredPath = path.join(IMPORT_DIR, viasStoredName);
        const viasBuffer = await viasFile.arrayBuffer();
        await writeFile(viasStoredPath, Buffer.from(viasBuffer));
        viasFilePath = process.env.NODE_ENV === "production" ? viasStoredPath : `documents/imports/${viasStoredName}`;
    }

    const newJob: NewCustomerImportJob = {
        id: jobId,
        operatorId,
        userId: currentUser.id,
        originalFileName: file.name,
        filePath: process.env.NODE_ENV === "production" ? storedPath : `documents/imports/${storedFileName}`,
        status: "queued",
        dataType: "job",
    };

    await db.insert(customerImportJobs).values(newJob);

    // Re-validate to show new job in UI (separate page for jobs import)
    revalidatePath("/admin/import/jobs");

    if (process.env.NODE_ENV === "production") {
        await processJobImportJob(jobId, viasFilePath);
    } else {
        void processJobImportJob(jobId, viasFilePath);
    }

    return { success: true, jobId };
}

async function processJobImportJob(jobId: string, viasFile?: string | null) {
    // Mark job as processing
    await db.update(customerImportJobs).set({ status: "processing" }).where(eq(customerImportJobs.id, jobId));

    // Fetch job row
    const [job] = await db.select().from(customerImportJobs).where(eq(customerImportJobs.id, jobId));
    if (!job) return;

    try {
        const absolutePath = path.isAbsolute(job.filePath) ? job.filePath : path.join(process.cwd(), "public", job.filePath);
        let rows: Record<string, any>[] = [];
        let viaRows: Record<string, any>[] = [];

        if (absolutePath.endsWith(".csv")) {
            const csvContent = await fs.readFile(absolutePath, "utf-8");
            rows = parse(csvContent, { columns: true, skip_empty_lines: true, trim: true });
        } else {
            const workbook = XLSX.readFile(absolutePath);
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });
        }

        if (viasFile) {
            const absVias = path.isAbsolute(viasFile) ? viasFile : path.join(process.cwd(), "public", viasFile);
            if (absVias.endsWith(".csv")) {
                const csvContent = await fs.readFile(absVias, "utf-8");
                viaRows = parse(csvContent, { columns: true, skip_empty_lines: true, trim: true });
            } else {
                const workbookV = XLSX.readFile(absVias);
                const sheetV = workbookV.Sheets[workbookV.SheetNames[0]];
                viaRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheetV, { defval: "" });
            }
        }

        const viaMap: Record<string, Record<string, any>[]> = {};
        const importedJobsMeta: { internalId: number; externalId: string; jobDate: Date; subRefs: string[] }[] = [];
        for (const v of viaRows) {
            if (v.job_id == null) continue;
            const key = String(v.job_id);
            if (!viaMap[key]) viaMap[key] = [];
            viaMap[key].push(v);
        }

        // store totalRows immediately
        await db.update(customerImportJobs).set({ totalRows: rows.length }).where(eq(customerImportJobs.id, jobId));

        let success = 0;
        let failed = 0;
        const errorLog: { row: number; error: string }[] = [];
        let newJobTempCounter = 0; // Initialize a counter for temporary prefixes

        for (let i = 0; i < rows.length; i++) {
            const r = rows[i]!;
            try {
                // Required fields validation
                if (!r.customer_email || !r.job_date || !r.type) {
                    throw new Error("customer_email, job_date and type are required");
                }

                // Fetch customer by email & operator
                const [customer] = await db
                    .select({ id: customers.id })
                    .from(customers)
                    .where(and(eq(customers.operatorId, job.operatorId), eq(customers.email, r.customer_email)))
                    .limit(1);

                if (!customer) {
                    throw new Error("Customer not found for given email");
                }

                // Parse job date
                const parseDate = (val: any): Date | null => {
                    if (!val) return null;
                    const s = String(val).trim();
                    if (s.toUpperCase() === "NULL") return null;
                    let iso = s.includes("T") ? s : s.replace(" ", "T");
                    // Append Z to treat as UTC if no timezone supplied
                    if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso)) {
                        iso += "Z";
                    }
                    const ts = Date.parse(iso);
                    return isNaN(ts) ? null : new Date(ts);
                };

                const jobDate = parseDate(r.job_date);
                if (jobDate === null) {
                    throw new Error("Invalid job_date format");
                }

                // Normalise simple helpers
                const toNumber = (val: any) => {
                    if (val === undefined || val === null || val === "") return 0;
                    const num = Number(val);
                    return isNaN(num) ? 0 : num;
                };

                const toTimestamp = (val: any): Date | null => {
                    return parseDate(val);
                };

                // Handle source (optional)
                let sourceId: string | null = null;
                if (r.source && typeof r.source === "string" && r.source.trim() !== "") {
                    const [existing] = await db
                        .select({ id: sourceTable.id })
                        .from(sourceTable)
                        .where(and(eq(sourceTable.operatorId, job.operatorId), eq(sourceTable.name, r.source)))
                        .limit(1);
                    if (existing) {
                        sourceId = existing.id;
                    } else {
                        sourceId = randomUUID();
                        await db.insert(sourceTable).values({
                            id: sourceId,
                            operatorId: job.operatorId,
                            name: r.source,
                            createdBy: job.userId,
                            updatedBy: job.userId,
                        });
                    }
                }

                const externalJobId = r.job_id ? String(r.job_id) : undefined;
                // Preserve external job ID as text; falls back to null if not provided
                const importJobIdValue = externalJobId ?? null;

                // Insert Job (prefix generated after insert)
                const [newJob] = await db
                    .insert(jobs)
                    .values({
                        operatorId: job.operatorId,
                        sourceId: sourceId,
                        customerId: customer.id,
                        quoteStatus: r.quote_status || "New",
                        bookingStatus: r.booking_status || "New",
                        jobDate: jobDate,
                        type: r.type,
                        totalPrice: toNumber(r.total_price ?? r.total_Price),
                        notes: r.notes,
                        prefix: externalJobId ? `TMP-${externalJobId}` : `TMP-${newJobTempCounter++}`,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        importJobId: importJobIdValue,
                    })
                    .returning({ id: jobs.id, type: jobs.type });

                if (!newJob) {
                    throw new Error("Failed to insert job");
                }

                // Generate and update prefix
                const prefix = generateJobPrefix(newJob.type as any, newJob.id);
                await db.update(jobs).set({ prefix }).where(eq(jobs.id, newJob.id));

                // Collection address
                const [collectionAddress] = await db
                    .insert(addresses)
                    .values({
                        name: r.collection_name,
                        latitude: r.collection_latitude ? Number(r.collection_latitude) : null,
                        longitude: r.collection_longitude ? Number(r.collection_longitude) : null,
                        departureDate: toTimestamp(r.collection_departure_date),
                        arrivalDate: toTimestamp(r.collection_arrival_date),
                        passengers: toNumber(r.collection_passengers),
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    } as any)
                    .returning({ id: addresses.id });

                // Destination address
                const [destinationAddress] = await db
                    .insert(addresses)
                    .values({
                        name: r.destination_name,
                        latitude: r.destination_latitude ? Number(r.destination_latitude) : null,
                        longitude: r.destination_longitude ? Number(r.destination_longitude) : null,
                        departureDate: toTimestamp(r.destination_departure_date),
                        arrivalDate: toTimestamp(r.destination_arrival_date),
                        passengers: toNumber(r.destination_passengers),
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    } as any)
                    .returning({ id: addresses.id });

                // Insert Journey
                const [newJourney] = await db
                    .insert(journeys)
                    .values({
                        jobId: newJob.id,
                        flightNumber: r.flight_number,
                        notes: r.journey_notes || r.notes,
                        isReturn: false,
                        totalPrice: toNumber(r.total_price ?? r.total_Price),
                        isFlightEnabled: r.flight_number ? true : false,
                        collectionAddressId: collectionAddress ? collectionAddress.id : null,
                        destinationAddressId: destinationAddress ? destinationAddress.id : null,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                    } as any)
                    .returning({ id: journeys.id });

                if (!newJourney) {
                    throw new Error("Failed to create journey");
                }

                // Insert Movement
                await db.insert(movements).values({
                    journeyId: newJourney.id,
                    price: toNumber(r.price),
                    vat: toNumber(r.vat),
                    vatType: r.vatType ?? r.vat_type,
                    totalPrice: toNumber(r.movement_total_price ?? r.total_Price),
                    numberOfDrivers: 1,
                    status: "Unassigned",
                    createdAt: new Date(),
                    updatedAt: new Date(),
                });

                // Insert Vias if provided
                if (externalJobId && viaMap[externalJobId]) {
                    for (const v of viaMap[externalJobId]) {
                        const [viaAddr] = await db.insert(addresses).values({
                            name: v.address,
                            passengers: v.passengers ? Number(v.passengers) : 0,
                            departureDate: toTimestamp(v.departure_date),
                            arrivalDate: toTimestamp(v.arrival_date),
                            latitude: v.latitude ? Number(v.latitude) : null,
                            longitude: v.longitude ? Number(v.longitude) : null,
                            createdAt: new Date(),
                            updatedAt: new Date(),
                        } as any).returning({ id: addresses.id });

                        if (!viaAddr) continue;

                        await db.insert(vias).values({
                            journeyId: newJourney.id,
                            addressId: viaAddr.id,
                            type: "pickup", // default; could be derived
                        } as any);
                    }
                }

                // store meta for sub_ref processing
                importedJobsMeta.push({
                    internalId: newJob.id,
                    externalId: externalJobId ?? "",
                    jobDate: jobDate!,
                    subRefs: (r.sub_ref ? String(r.sub_ref) : "").split(",").map((s: string) => s.trim()).filter(Boolean),
                });

                success++;
            } catch (err) {
                failed++;
                if (errorLog.length < 1000) {
                    errorLog.push({ row: i + 1, error: (err as Error).message });
                }
            }

            const processed = success + failed;
            if (processed % BATCH_SIZE === 0) {
                await db.update(customerImportJobs).set({ processedRows: processed, successCount: success, failureCount: failed, updatedAt: new Date() }).where(eq(customerImportJobs.id, jobId));
            }
        }

        // ---- Post process sub_ref groups ----
        const groups = new Map<string, { internalId: number; jobDate: Date }[]>();
        for (const meta of importedJobsMeta) {
            if (meta.subRefs.length < 2) continue; // only groups with more than 1
            const key = [...new Set(meta.subRefs)].sort().join(",");
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key)!.push({ internalId: meta.internalId, jobDate: meta.jobDate });
        }

        for (const entries of groups.values()) {
            if (entries.length < 2) continue;
            // find earliest
            let earliest = entries[0];
            for (const e of entries) {
                if (e.jobDate < earliest.jobDate) earliest = e;
            }
            const toDelete = entries.filter(e => e.internalId !== earliest.internalId).map(e => e.internalId);
            if (toDelete.length) {
                await db.update(journeys).set({ jobId: earliest.internalId }).where(inArray(journeys.jobId, toDelete));
                await db.delete(jobs).where(inArray(jobs.id, toDelete));
            }
        }

        await db.update(customerImportJobs).set({
            status: "completed",
            totalRows: rows.length,
            processedRows: rows.length,
            successCount: success,
            failureCount: failed,
            errorLog: errorLog.length ? JSON.stringify(errorLog) : null,
            completedAt: new Date(),
        }).where(eq(customerImportJobs.id, jobId));

    } catch (err) {
        await db.update(customerImportJobs).set({ status: "failed", errorLog: (err as Error).message }).where(eq(customerImportJobs.id, jobId));
    }
}

/**
 * Fetch recent import jobs for the current user (limited to 10).
 */
export async function getCustomerImportJobs(type: "customer" | "job" = "customer") {
    const currentUser = await getUserSessionOrThrow();
    return db
        .select()
        .from(customerImportJobs)
        .where(and(eq(customerImportJobs.userId, currentUser.id), eq(customerImportJobs.dataType, type)))
        .orderBy(desc(customerImportJobs.createdAt))
        .limit(10);
}

// Client fetch action (no fail) returns last 10 jobs for current user
export async function fetchImportJobsForClient(type: "customer" | "job" = "customer") {
    try {
        const currentUser = await getUserSessionOrThrow();
        return db
            .select()
            .from(customerImportJobs)
            .where(and(eq(customerImportJobs.userId, currentUser.id), eq(customerImportJobs.dataType, type)))
            .orderBy(desc(customerImportJobs.createdAt))
            .limit(10);
    } catch {
        return [];
    }
} 