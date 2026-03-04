"use client"

import { debounce } from "lodash"
import { useCallback, useState } from "react"
import FormDataManager from "~/components/features/settings/shared/FormDataManager"
import { useAuthSession } from "~/hooks/queries/use-auth"
import { useToast } from "~/hooks/ui/use-toast"

import type { z } from "zod"
import {
    useAddEmailTemplate,
    useDeleteEmailTemplate,
    useEditEmailTemplate,
    useEmailTemplates,
} from "~/hooks/queries/use-email-template"

import { contactColumns } from "./columns"
import ContactFormFields from "./contact-form"
import type { Contact } from "./schemas"
import { contactSchema } from "./schemas"

type ContactFormValues = z.infer<typeof contactSchema>

export default function ContactManager() {
    const { success, error } = useToast()
    const { data: session } = useAuthSession()

    const [searchValue, setSearchValue] = useState("")
    const [debouncedSearchValue, setDebouncedSearchValue] = useState("")
    const [page, setPage] = useState(1)
    const [pageSize, setPageSize] = useState(10)

    const debouncedSearch = useCallback(
        debounce((value: string) => {
            setDebouncedSearchValue(value)
        }, 500),
        []
    )

    const { data, isLoading } = useEmailTemplates({
        search: debouncedSearchValue,
        page,
        limit: pageSize,
    })

    const addEmailTemplate = useAddEmailTemplate()
    const editEmailTemplate = useEditEmailTemplate()
    const deleteEmailTemplate = useDeleteEmailTemplate()

    return (
        <main className="w-full space-y-8">
            {/* Update: editorContent is now HTML string */}
            <FormDataManager<ContactFormValues, Contact>
                title="Email Template"
                schema={contactSchema}
                defaultData={data?.data || []}
                isLoading={isLoading}
                searchValue={searchValue}
                onSearchChange={(value) => {
                    setSearchValue(value)
                    debouncedSearch(value)
                }}
                page={page}
                pageSize={pageSize}
                total={data?.meta?.total || 0}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
                onDeleteItem={async (id: string) => {
                    try {
                        await deleteEmailTemplate.mutateAsync(id)
                        success("Email template deleted successfully")
                    } catch (err) {
                        error("Failed to delete email template")
                        throw err
                    }
                }}
                columns={(handlers) => contactColumns(handlers)}
                renderForm={({
                    register,
                    errors,
                    editorContent,
                    setEditorContent,
                    editorError,
                }) => (
                    <ContactFormFields
                        register={register}
                        errors={errors}
                        editorContent={editorContent ?? "<p></p>"}
                        setEditorContent={setEditorContent}
                        editorError={editorError}
                    />
                )}
                createItem={async (values, editingId, editorContent) => {
                    const payload = {
                        ...values,
                        editorContent, // HTML string from Lexical
                        ...(editingId
                            ? { updatedBy: session?.user?.id }
                            : { createdBy: session?.user?.id }),
                    }

                    try {
                        if (editingId) {
                            const response = await editEmailTemplate.mutateAsync({
                                id: editingId,
                                data: payload,
                            })
                            if (response?.success) {
                                success("Email template updated")
                                return { ...payload, id: editingId }
                            }
                            throw new Error(response?.error || "Failed to update email template")
                        } else {
                            const response = await addEmailTemplate.mutateAsync(payload)
                            if (response?.success && response.template?.id) {
                                success("Email template added")
                                return { ...payload, id: response.template.id }
                            }
                            throw new Error(response?.error || "Failed to add email template")
                        }
                    } catch (err) {
                        throw err
                    }
                }}
            />
        </main>
    )
}
