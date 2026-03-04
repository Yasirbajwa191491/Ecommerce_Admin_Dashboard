import { z } from "zod";

export const journeyTypeSchema = z.object({
    operatorId: z.string(),
    name: z
        .string()
        .min(1, "Journey type is required")
        .max(100, "Journey type must be 100 characters or fewer"),
    position: z.number().optional(),
});