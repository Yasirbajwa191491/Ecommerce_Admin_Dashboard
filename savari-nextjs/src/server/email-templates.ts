"use server";

import { and, asc, desc, eq, isNull, not, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "~/db/drizzle";
import { user } from "~/db/schema/auth-schema";
import { emailTemplates } from "~/db/schema/email-template-schema";
import { withFailSafeObject } from "~/lib/utils/security-helpers";
import { getUserSessionOrThrow } from "~/server/services/require-user";

// Schema for validation
const emailTemplateSchema = z.object({
    name: z.string().min(1, "Template name is required"),
    subject: z.string().min(1, "Subject is required"),
    editorContent: z.any(),
    createdBy: z.string().optional(),
});

const emailTemplateQueryParamsSchema = z.object({
    page: z.coerce.number().min(1).default(1),
    limit: z.coerce.number().min(1).max(100).default(20),
    search: z.string().optional(),
    sortBy: z.enum(["name", "subject", "createdAt"]).default("createdAt"),
    sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type EmailTemplateQueryParams = z.infer<typeof emailTemplateQueryParamsSchema>;

// ✅ Reusable fields
const emailTemplateFields = {
    id: emailTemplates.id,
    operatorId: emailTemplates.operatorId,
    name: emailTemplates.name,
    subject: emailTemplates.subject,
    editorContent: emailTemplates.editorContent,
    createdBy: emailTemplates.createdBy,
    updatedBy: emailTemplates.updatedBy,
    createdAt: emailTemplates.createdAt,
    updatedAt: emailTemplates.updatedAt,
    deletedAt: emailTemplates.deletedAt,
};

// List Email Templates
export async function getEmailTemplates(params: Partial<EmailTemplateQueryParams> = {}, id: string) {
    return withFailSafeObject(async (operatorId: string) => {
        const validated = emailTemplateQueryParamsSchema.parse(params);
        const { page, limit, search, sortBy, sortOrder } = validated;
        const offset = (page - 1) * limit;

        const whereConditions = [
            eq(emailTemplates.operatorId, operatorId),
            isNull(emailTemplates.deletedAt),
        ];

        if (search?.trim()) {
            const pattern = `%${search}%`;
            whereConditions.push(sql`(
                ${emailTemplates.name} ILIKE ${pattern} OR
                ${emailTemplates.subject} ILIKE ${pattern}
            )`);
        }

        const sortFn = sortOrder === "asc" ? asc : desc;
        const sortField = {
            name: emailTemplates.name,
            subject: emailTemplates.subject,
            createdAt: emailTemplates.createdAt,
        }[sortBy];

        const countResult = await db
            .select({ count: sql<number>`count(*)` })
            .from(emailTemplates)
            .where(and(...whereConditions));

        const total = countResult[0]?.count ?? 0;
        const totalPages = Math.ceil(total / limit);

        const data = await db
            .select({
                ...emailTemplateFields,
                createdByName: user.name,
            })
            .from(emailTemplates)
            .leftJoin(user, eq(emailTemplates.createdBy, user.id))
            .where(and(...whereConditions))
            .orderBy(sortFn(sortField))
            .limit(limit)
            .offset(offset);

        return {
            data,
            meta: {
                total,
                page,
                limit,
                totalPages,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
            },
        };
    });
}

// Get Email Template by ID
export async function getEmailTemplateById(id: string) {
    return withFailSafeObject(async (operatorId: string) => {
        const [template] = await db
            .select({
                ...emailTemplateFields,
                createdByName: user.name,
            })
            .from(emailTemplates)
            .leftJoin(user, eq(emailTemplates.createdBy, user.id))
            .where(and(
                eq(emailTemplates.id, id),
                eq(emailTemplates.operatorId, operatorId),
                isNull(emailTemplates.deletedAt)
            ));

        return template ?? null;
    });
}

// Create Email Template
export async function createEmailTemplate(data: {
    name: string;
    subject: string;
    editorContent: unknown;
    createdBy?: string;
}, id: string) {
    return withFailSafeObject(async (operatorId: string) => {
        const validated = emailTemplateSchema.parse(data);
        const user = await getUserSessionOrThrow();

        const existing = await db
            .select({ id: emailTemplates.id })
            .from(emailTemplates)
            .where(and(
                eq(emailTemplates.name, validated.name),
                eq(emailTemplates.operatorId, operatorId),
                isNull(emailTemplates.deletedAt)
            ))
            .limit(1);

        if (existing.length > 0) {
            return {
                success: false,
                error: "An email template with this name already exists.",
            };
        }

        const [inserted] = await db.insert(emailTemplates).values({
            id: crypto.randomUUID(),
            operatorId,
            name: validated.name,
            subject: validated.subject,
            editorContent: validated.editorContent,
            updatedBy: user.id,
            createdBy: user.id,
        }).returning();

        return { success: true, template: inserted };
    });
}

// Update Email Template
export async function updateEmailTemplate(id: string, data: Partial<{
    name: string;
    subject: string;
    editorContent: unknown;
}>, operatorIdParam: string) {
    return withFailSafeObject(async (operatorId: string = operatorIdParam) => {
        const user = await getUserSessionOrThrow();

        if (data.name) {
            const nameValid = emailTemplateSchema.shape.name.parse(data.name);

            const existing = await db
                .select({ id: emailTemplates.id })
                .from(emailTemplates)
                .where(and(
                    eq(emailTemplates.name, nameValid),
                    eq(emailTemplates.operatorId, operatorId),
                    not(eq(emailTemplates.id, id)),
                    isNull(emailTemplates.deletedAt)
                ))
                .limit(1);

            if (existing.length > 0) {
                return {
                    success: false,
                    error: "An email template with this name already exists.",
                };
            }
        }

        const [updated] = await db
            .update(emailTemplates)
            .set({
                ...data,
                updatedBy: user.id,
                updatedAt: new Date(),
            })
            .where(and(
                eq(emailTemplates.id, id),
                eq(emailTemplates.operatorId, operatorId),
                isNull(emailTemplates.deletedAt)
            ))
            .returning();

        return { success: true, template: updated };
    });
}

// Soft Delete Email Template
export async function deleteEmailTemplate(id: string, operatorIdParam: string) {
    return withFailSafeObject(async (operatorId: string = operatorIdParam) => {
        const user = await getUserSessionOrThrow();

        await db
            .update(emailTemplates)
            .set({
                deletedAt: new Date(),
                updatedBy: user.id,
                updatedAt: new Date(),
            })
            .where(and(
                eq(emailTemplates.id, id),
                eq(emailTemplates.operatorId, operatorId),
                isNull(emailTemplates.deletedAt)
            ));

        return { success: true };
    });
}
