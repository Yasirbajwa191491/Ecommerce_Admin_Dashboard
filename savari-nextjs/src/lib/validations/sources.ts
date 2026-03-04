import { z } from 'zod';

export const sourceSchema = z.object({
    name: z.string()
        .min(1, "Source name is required")
        .max(50, "Source name must be 50 characters or fewer")
        .refine(name => /^[a-zA-Z0-9\s\-_]+$/.test(name), {
            message: "Source name can only contain letters, numbers, spaces, hyphens and underscores"
        }),
    operatorId: z.string().min(1, "Operator ID is required"),
    position: z.number().optional(),
});

export const sourceUpdateSchema = z.object({
    name: z.string()
        .min(1, "Source name is required")
        .max(50, "Source name must be 50 characters or fewer")
        .refine(name => /^[a-zA-Z0-9\s\-_]+$/.test(name), {
            message: "Source name can only contain letters, numbers, spaces, hyphens and underscores"
        }),
    position: z.number().optional(),
});

export const sourceReorderSchema = z.object({
    orderedIds: z.array(z.string().min(1, "Source ID is required"))
});

export type SourceData = z.infer<typeof sourceSchema>;
export type SourceUpdateData = z.infer<typeof sourceUpdateSchema>;
export type SourceReorderData = z.infer<typeof sourceReorderSchema>; 