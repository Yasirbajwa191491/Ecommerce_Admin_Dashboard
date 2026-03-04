import { ErrorTracker } from "../error-tracking";
import { logger } from "./logger";

interface OperationContext {
  userId?: string;
  operatorId?: string;
  operation: string;
  metadata?: Record<string, unknown>;
}

/**
 * Safe database insert wrapper with PostHog error tracking
 */
export async function safeDbInsert<T>(
  operationName: string,
  action: () => Promise<T>,
  context?: Partial<OperationContext>,
): Promise<T> {
  try {
    const startTime = Date.now();
    const result = await action();
    const duration = Date.now() - startTime;

    logger.info(`DB insert succeeded: ${operationName}`, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: {
        duration,
        ...context?.metadata,
      },
    });

    // Track slow queries
    if (duration > 1000) {
      ErrorTracker.trackPerformanceIssue('slow_database_operation', {
        duration,
      }, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
        metadata: { operation_type: 'insert' },
      });
    }

    return result;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`DB insert failed: ${operationName}`, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: context?.metadata,
    });

    // Track error with PostHog
    ErrorTracker.trackDatabaseError('insert', operationName, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      metadata: context?.metadata,
    });

    // Log error details for debugging
    console.error(`Database insert operation failed: ${operationName}`, {
      error: error.message,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}

/**
 * Safe database update wrapper with PostHog error tracking
 */
export async function safeDbUpdate<T>(
  operationName: string,
  action: () => Promise<T>,
  context?: Partial<OperationContext>,
): Promise<T> {
  try {
    const startTime = Date.now();
    const result = await action();
    const duration = Date.now() - startTime;

    logger.info(`DB update succeeded: ${operationName}`, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: {
        duration,
        ...context?.metadata,
      },
    });

    // Track slow queries
    if (duration > 1000) {
      ErrorTracker.trackPerformanceIssue('slow_database_operation', {
        duration,
      }, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
        metadata: { operation_type: 'update' },
      });
    }

    return result;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`DB update failed: ${operationName}`, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: context?.metadata,
    });

    // Track error with PostHog
    ErrorTracker.trackDatabaseError('update', operationName, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      metadata: context?.metadata,
    });

    // Log error details for debugging
    console.error(`Database update operation failed: ${operationName}`, {
      error: error.message,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}

/**
 * Safe database select wrapper with PostHog error tracking
 */
export async function safeDbSelect<T>(
  operationName: string,
  action: () => Promise<T>,
  context?: Partial<OperationContext>,
): Promise<T> {
  try {
    const startTime = Date.now();
    const result = await action();
    const duration = Date.now() - startTime;

    // Only log slow queries to avoid noise
    if (duration > 1000) {
      logger.warn(`Slow DB select: ${operationName}`, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
        metadata: {
          duration,
          ...context?.metadata,
        },
      });

      // Track slow queries
      ErrorTracker.trackPerformanceIssue('slow_database_operation', {
        duration,
      }, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
        metadata: { operation_type: 'select' },
      });
    }

    return result;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`DB select failed: ${operationName}`, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: context?.metadata,
    });

    // Track error with PostHog
    ErrorTracker.trackDatabaseError('select', operationName, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      metadata: context?.metadata,
    });

    // Log error details for debugging
    console.error(`Database select operation failed: ${operationName}`, {
      error: error.message,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}

/**
 * Safe database delete wrapper with PostHog error tracking
 */
export async function safeDbDelete<T>(
  operationName: string,
  action: () => Promise<T>,
  context?: Partial<OperationContext>,
): Promise<T> {
  try {
    const startTime = Date.now();
    const result = await action();
    const duration = Date.now() - startTime;

    logger.info(`DB delete succeeded: ${operationName}`, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: {
        duration,
        ...context?.metadata,
      },
    });

    // Track slow queries
    if (duration > 1000) {
      ErrorTracker.trackPerformanceIssue('slow_database_operation', {
        duration,
      }, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
        metadata: { operation_type: 'delete' },
      });
    }

    return result;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`DB delete failed: ${operationName}`, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: context?.metadata,
    });

    // Track error with PostHog
    ErrorTracker.trackDatabaseError('delete', operationName, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      metadata: context?.metadata,
    });

    // Log error details for debugging
    console.error(`Database delete operation failed: ${operationName}`, {
      error: error.message,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}

/**
 * Safe API operation wrapper with PostHog error tracking
 */
export async function safeApiOperation<T>(
  operationName: string,
  action: () => Promise<T>,
  context?: Partial<OperationContext>,
): Promise<T> {
  try {
    const startTime = Date.now();
    const result = await action();
    const duration = Date.now() - startTime;

    logger.info(`API operation succeeded: ${operationName}`, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: {
        duration,
        ...context?.metadata,
      },
    });

    // Track slow API operations
    if (duration > 2000) {
      ErrorTracker.trackPerformanceIssue('slow_api_operation', {
        duration,
      }, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
      });
    }

    return result;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    logger.error(`API operation failed: ${operationName}`, error, {
      userId: context?.userId,
      operatorId: context?.operatorId,
      operation: operationName,
      metadata: context?.metadata,
    });

    // Track API error with PostHog
    ErrorTracker.trackApiError(
      operationName,
      'UNKNOWN',
      0,
      error,
      {
        userId: context?.userId,
        operatorId: context?.operatorId,
        metadata: context?.metadata,
      }
    );

    // Log error details for debugging
    console.error(`API operation failed: ${operationName}`, {
      error: error.message,
      stack: error.stack,
      context,
      timestamp: new Date().toISOString(),
    });

    throw error;
  }
}

/**
 * Enhanced database operation wrapper with auto-retry logic and PostHog tracking
 */
export async function safeDbOperation<T>(
  operationType: "insert" | "update" | "select" | "delete",
  operationName: string,
  action: () => Promise<T>,
  context?: Partial<OperationContext>,
  retries: number = 0,
): Promise<T> {
  const wrappers = {
    insert: safeDbInsert,
    update: safeDbUpdate,
    select: safeDbSelect,
    delete: safeDbDelete,
  };

  try {
    return await wrappers[operationType](operationName, action, context);
  } catch (err) {
    // Retry logic for transient errors
    if (retries > 0 && isRetryableError(err)) {
      logger.warn(`Retrying ${operationType} operation: ${operationName}`, {
        userId: context?.userId,
        operatorId: context?.operatorId,
        operation: operationName,
        metadata: {
          retriesLeft: retries,
          error: err,
          ...context?.metadata,
        },
      });

      // Track retry attempt
      ErrorTracker.trackErrorRecovery(
        'database_error',
        'auto_retry',
        {
          userId: context?.userId,
          operatorId: context?.operatorId,
          operation: operationName,
          metadata: { retriesLeft: retries },
        }
      );

      await delay(1000); // Wait 1 second before retry
      return safeDbOperation(
        operationType,
        operationName,
        action,
        context,
        retries - 1,
      );
    }

    throw err;
  }
}

/**
 * Check if an error is retryable (connection issues, timeouts, etc.)
 */
function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const retryableMessages = [
      "connection",
      "timeout",
      "network",
      "ECONNRESET",
      "ENOTFOUND",
      "ETIMEDOUT",
    ];

    return retryableMessages.some((msg) =>
      error.message.toLowerCase().includes(msg.toLowerCase()),
    );
  }

  return false;
}

/**
 * Simple delay utility for retries
 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Capture custom business event with logging and PostHog tracking
 */
export function captureBusinessEvent(
  eventName: string,
  context: Record<string, unknown>,
  level: "info" | "warning" | "error" = "info",
) {
  logger.info(`Business event: ${eventName}`, {
    operation: eventName,
    metadata: context,
  });

  // Track business event with PostHog
  if (typeof window !== 'undefined') {
    ErrorTracker.trackPerformanceIssue('business_event', {}, {
      action: eventName,
      metadata: context,
    });
  }

  // Log to console for visibility
  console.log(`📊 Business Event: ${eventName}`, {
    level,
    context,
    timestamp: new Date().toISOString(),
  });
}
