"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useActiveOperator, useAuthUser } from '~/hooks/queries/use-auth';
import {
    createEmailTemplate,
    deleteEmailTemplate,
    getEmailTemplates,
    updateEmailTemplate,
} from "~/server/email-templates";

export interface EmailTemplate {
    id: string;
    name: string;
    subject: string;
    editorContent: unknown;
    createdAt: Date | null;
    updatedAt: Date | null;
    createdBy: string | null;
    createdByName?: string | null;
}

type CreateEmailTemplateInput = {
    name: string;
    subject: string;
    editorContent: unknown;
    createdBy?: string;
};

type UpdateEmailTemplateInput = {
    id: string;
    data: Partial<{
        name: string;
        subject: string;
        editorContent: unknown;
    }>;
};

type EmailTemplateQueryParams = {
    search?: string;
    page?: number;
    limit?: number;
};

// Query Keys
const QUERY_KEYS = {
    emailTemplates: (operatorId: string | null) =>
        ["email-templates", operatorId] as const,
    emailTemplatesWithParams: (
        operatorId: string | null,
        params: Partial<EmailTemplateQueryParams>
    ) => ["email-templates", operatorId, params] as const,
};

// ✅ Fetch Email Templates (with pagination support)
export function useEmailTemplates(
    params: Partial<EmailTemplateQueryParams> = {}
) {
    const activeOperator = useActiveOperator();

    return useQuery({
        queryKey: QUERY_KEYS.emailTemplatesWithParams(
            activeOperator?.id || null,
            params
        ),
        queryFn: async () => {
            if (!activeOperator?.id) throw new Error("Missing operator ID");
            const result = await getEmailTemplates(params, activeOperator.id);
            return result || { data: [], meta: { total: 0 } };
        },
        enabled: !!activeOperator?.id,
        staleTime: 1000 * 60 * 5,
        gcTime: 1000 * 60 * 10,
    });
}

// ✅ Add Email Template
export function useAddEmailTemplate() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();
    const user = useAuthUser();

    return useMutation({
        mutationFn: async (data: CreateEmailTemplateInput) => {
            if (!activeOperator?.id) throw new Error("Missing operator ID");
            if (!user?.id) throw new Error("Missing user ID");

            const payload = {
                ...data,
                createdBy: user.id,
            };

            const result = await createEmailTemplate(payload, activeOperator.id);
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to add email template");
            }
            return result;
        },
        onError: (error: Error) => {
            toast.error(error.message);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: ["email-templates"],
                exact: false,
            });
        },
    });
}

// ✅ Edit Email Template
export function useEditEmailTemplate() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async ({ id, data }: UpdateEmailTemplateInput) => {
            if (!activeOperator?.id) throw new Error("Missing operator ID");
            const result = await updateEmailTemplate(id, data, activeOperator.id);
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to update email template");
            }
            return result;
        },
        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({
                queryKey: ["email-templates"],
                exact: false,
            });

            const previous = queryClient.getQueriesData<{
                data: EmailTemplate[];
                meta: unknown;
            }>({
                queryKey: ["email-templates"],
            });

            previous.forEach(([key, value]) => {
                if (!value) return;
                const updated = {
                    ...value,
                    data: value.data.map((item) =>
                        item.id === id
                            ? { ...item, ...data, updatedAt: new Date() }
                            : item
                    ),
                };
                queryClient.setQueryData(key, updated);
            });

            return { previous };
        },
        onError: (error, _, context) => {
            context?.previous?.forEach(([key, value]) => {
                queryClient.setQueryData(key, value);
            });
            toast.error(error.message);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: ["email-templates"],
                exact: false,
            });
        },
    });
}

// ✅ Delete Email Template
export function useDeleteEmailTemplate() {
    const queryClient = useQueryClient();
    const activeOperator = useActiveOperator();

    return useMutation({
        mutationFn: async (id: string) => {
            if (!activeOperator?.id) throw new Error("Missing operator ID");
            const result = await deleteEmailTemplate(id, activeOperator.id) as { success: boolean; error?: string };
            if (!result || !result.success) {
                throw new Error(result?.error || "Failed to delete email template");
            }
            return result;
        },
        onMutate: async (id) => {
            await queryClient.cancelQueries({
                queryKey: ["email-templates"],
                exact: false,
            });

            const previous = queryClient.getQueriesData<{
                data: EmailTemplate[];
                meta: unknown;
            }>({
                queryKey: ["email-templates"],
            });

            previous.forEach(([key, value]) => {
                if (!value) return;
                const updated = {
                    ...value,
                    data: value.data.filter((item) => item.id !== id),
                };
                queryClient.setQueryData(key, updated);
            });

            return { previous };
        },
        onError: (error, _, context) => {
            context?.previous?.forEach(([key, value]) => {
                queryClient.setQueryData(key, value);
            });
            toast.error(error.message);
        },
        onSettled: () => {
            void queryClient.invalidateQueries({
                queryKey: ["email-templates"],
                exact: false,
            });
        },
    });
}
