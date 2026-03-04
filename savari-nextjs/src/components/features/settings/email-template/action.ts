"use server";

import {
    createEmailTemplate,
    deleteEmailTemplate,
    getEmailTemplates,
    updateEmailTemplate,
} from "~/server/email-templates";
import { type EmailTemplateFormValues } from "~/types/email-templates";

// Fetch list with filters (for client table pagination/search)
export async function fetchEmailTemplates(params: any = {}) {
    return getEmailTemplates(params);
}

// Add new email template
export async function addEmailTemplate(data: EmailTemplateFormValues) {
    return createEmailTemplate({
        ...data,
    });
}

// Edit/update template by ID
export async function editEmailTemplate(id: string, data: Partial<EmailTemplateFormValues>) {
    return updateEmailTemplate(id, data);
}

// Delete template by ID (soft delete)
export async function removeEmailTemplate(id: string) {
    return deleteEmailTemplate(id);
}
