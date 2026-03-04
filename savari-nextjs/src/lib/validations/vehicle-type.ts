import { z } from "zod";
export const vehicleTypeSchema = z.object({
    operatorId: z.string(),
    name: z.string().min(1, "Vehicle name is required").max(100, "Vehicle type must be 100 characters or fewer"),
    description: z.string().optional(),
    position: z.number().optional(),
});