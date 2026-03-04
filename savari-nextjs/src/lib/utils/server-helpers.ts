import type { ZodSchema } from "zod";

// Consistent server response type
export type ServerResponse<T> = {
    success: boolean;
    data?: T;
    error?: string;
    validationErrors?: Record<string, string>;
};

// Generic server function wrapper for consistent error handling
export async function withServerValidation<T, U>(
    validationSchema: ZodSchema<T>,
    data: T,
    serverFn: (validatedData: T) => Promise<U>
): Promise<ServerResponse<U>> {
    try {
        const validatedData = await validationSchema.parseAsync(data);
        const result = await serverFn(validatedData);
        return createSuccessResponse(result);
    } catch (error) {
        return createErrorResponse(error instanceof Error ? error.message : "Validation failed");
    }
}

// Success response helper
export function createSuccessResponse<T>(data: T): ServerResponse<T> {
    return { success: true, data };
}

// Error response helper
export function createErrorResponse(error: string): ServerResponse<never> {
    return { success: false, error };
}

// Legacy functions for backward compatibility - TODO: Remove these when migrating other files
// These are imported dynamically to avoid server-only code issues

// Authentication & validation wrapper - reusable across all server files
export async function withAuth<T>(
    operatorId: string,
    action: (user: { id: string }, operatorId: string) => Promise<T>
): Promise<ServerResponse<T>> {
    try {
        if (!operatorId) {
            return { success: false, error: "Operator ID is required" };
        }

        // Dynamic import to avoid server-only code in client bundles
        const { getUserSessionOrThrow } = await import("../../server/services/require-user");
        const user = await getUserSessionOrThrow();
        const result = await action(user, operatorId);

        return { success: true, data: result };
    } catch (error) {

        // Handle unique constraint violations
        if (error instanceof Error && error.message.includes('unique constraint')) {
            return { success: false, error: "A record with this name already exists" };
        }

        return {
            success: false,
            error: error instanceof Error ? error.message : "Operation failed"
        };
    }
}

// Validation wrapper - reusable across all server files
export function validateInput<T>(
    schema: ZodSchema<T>,
    data: unknown
): { success: boolean; data?: T; error?: string } {
    const validation = schema.safeParse(data);
    if (!validation.success) {
        return {
            success: false,
            error: validation.error.errors[0]?.message ?? "Validation failed"
        };
    }
    return { success: true, data: validation.data };
} 