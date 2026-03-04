import { z } from "zod"

// 🟡 Zod schema used for form validation
export const contactSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(1, "Name is required!!").max(50, "Name must be less than 50 characters"),
    subject: z.string().min(1, "Subject is required").max(50, "Subject must be less than 50 characters"),
    editorContent: z.any().optional(),
    createdBy: z.string().optional(),       // ✅ match server field name
    updatedAt: z.union([z.string(), z.date()]).optional(), // ✅ match server field name
})

// ✅ This type is used inside `useForm`
export type ContactFormValues = z.infer<typeof contactSchema>

// ✅ Full type required by FormDataManager — with `id: string`
export type Contact = ContactFormValues & { id: string }