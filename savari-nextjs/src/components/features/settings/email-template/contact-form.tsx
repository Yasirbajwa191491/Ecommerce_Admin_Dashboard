"use client"

import type { FieldErrors, UseFormRegister } from "react-hook-form"
import EditorTemplate from "~/components/features/shared/text-editor"
import { Input } from "~/components/ui/input"
import { Label } from "~/components/ui/label"
import type { ContactFormValues } from "./schemas"

type ContactFormFieldsProps = {
    register: UseFormRegister<ContactFormValues>
    errors: FieldErrors<ContactFormValues>
    editorContent: string
    setEditorContent: (val: string) => void
    editorError: string | null
}

export default function ContactFormFields({
    register,
    errors,
    editorContent,
    setEditorContent,
    editorError,
}: ContactFormFieldsProps) {
    return (
        <>
            <div className="mb-2">
                <Label className="block mb-1 text-sm font-medium text-gray-700">
                    Template Name
                </Label>
                <Input {...register("name")} />
                {errors.name && (
                    <p className="text-xs text-red-500 mt-1">
                        {errors.name.message}
                    </p>
                )}
            </div>

            <div className="mb-2">
                <Label className="block mb-1 text-sm font-medium text-gray-700">
                    Email Subject
                </Label>
                <Input {...register("subject")} />
                {errors.subject && (
                    <p className="text-xs text-red-500 mt-1">
                        {errors.subject.message}
                    </p>
                )}
            </div>

            <div className="mb-2">
                <Label className="block mb-1 text-sm font-medium text-gray-700">
                    Email Body
                </Label>
                <EditorTemplate
                    initialHtml={editorContent || "<p></p>"}
                    onHtmlChange={setEditorContent}
                />
                {editorError && (
                    <p className="text-xs text-red-500 mt-1">
                        {editorError}
                    </p>
                )}
            </div>
        </>
    )
}
