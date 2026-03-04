import { z } from "zod";

export const luggageTypeSchema = z.object({
    operatorId: z.string(),
    name: z
        .string()
        .min(1, "Luggage type is required")
        .max(100, "Luggage type must be 100 characters or fewer"),
    description: z.string().optional(),
    position: z.number().optional(),
});