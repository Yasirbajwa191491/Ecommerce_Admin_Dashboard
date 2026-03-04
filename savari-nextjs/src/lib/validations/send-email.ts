import { z } from "zod";

export const emailSchema = z.object({
    to: z.string()
        .min(1, "Recipient is required")
        .refine((val) => z.string().email().safeParse(val).success, {
            message: "Invalid email address",
        }),
    cc: z.string().email("Invalid CC email address").or(z.literal("")),
    bcc: z.string().email("Invalid BCC email address").or(z.literal("")),
    subject: z.string().min(1, "Subject is required"),
});


export type EmailData = z.infer<typeof emailSchema>;

export const validateEmailData = (data: EmailData) => {
    try {
        emailSchema.parse(data);
        return { success: true, errors: null };
    } catch (error) {
        if (error instanceof z.ZodError) {
            const errors = error.flatten().fieldErrors;
            return { success: false, errors };
        }
        return { success: false, errors: null };
    }
};