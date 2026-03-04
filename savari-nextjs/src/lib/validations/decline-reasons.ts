import { z } from 'zod';
import { DeclineReasonType } from '~/db/schema/decline-reasons';

export const declineReasonSchema = z.object({
    name: z.string()
        .min(1, "Decline reason is required")
        .max(100, "Decline reason must be 100 characters or fewer"),
    type: z.enum([DeclineReasonType.BOOKINGS, DeclineReasonType.QUOTES]),
    operatorId: z.string().min(1, "Operator ID is required"),
    position: z.number().optional(),
});

export type DeclineReasonData = z.infer<typeof declineReasonSchema>;