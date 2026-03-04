import { z } from "zod";

export const vehicleClassSchema = z.object({
    operatorId: z.string(),
    name: z.string().min(1, "Class name is required").max(100, "Vehicle class must be 100 characters or fewer"),
    description: z.string().optional(),
    position: z.number().optional(),
});