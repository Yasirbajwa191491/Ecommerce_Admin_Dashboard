import { getCurrentOperatorIdForUser } from "~/server/services/require-user";

/**
 * Fail-safe wrapper for database operations
 * Returns empty results if operator context fails (fail-closed approach)
 */
export async function withFailSafeOperatorContext<T>(
    operation: (operatorId: string) => Promise<T>,
    fallback: T
): Promise<T> {
    try {
        const operatorId = await getCurrentOperatorIdForUser();

        if (!operatorId) {
            return fallback; // Fail-closed: return empty instead of all data
        }

        const result = await operation(operatorId);
        return result;
    } catch (error) {
        return fallback; // Fail-closed: return empty instead of all data
    }
}

/**
 * Fail-safe wrapper for array operations
 */
export async function withFailSafeArray<T>(
    operation: (operatorId: string) => Promise<T[]>
): Promise<T[]> {
    return withFailSafeOperatorContext(operation, []);
}

/**
 * Fail-safe wrapper for single object operations
 */
export async function withFailSafeObject<T>(
    operation: (operatorId: string) => Promise<T | null>
): Promise<T | null> {
    return withFailSafeOperatorContext(operation, null);
}

/**
 * Security audit logging
 */
export function logSecurityEvent(event: string, details: Record<string, unknown>) {
    // In production, send to security monitoring service
    if (process.env.NODE_ENV === 'production') {
        // TODO: Send to security monitoring service
        // Example: await securityMonitor.log(event, details);
    }
} 