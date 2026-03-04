// Error type definitions for better type safety

export interface DatabaseError extends Error {
    name: 'DatabaseError';
    operation: string;
    table?: string;
    constraint?: string;
    code?: string;
}

export interface ValidationError extends Error {
    name: 'ValidationError';
    field: string;
    value?: unknown;
    constraint: string;
}

export interface AuthError extends Error {
    name: 'AuthError';
    userId?: string;
    operation: string;
    provider?: string;
}

export interface BusinessError extends Error {
    name: 'BusinessError';
    code: string;
    context?: Record<string, unknown>;
}

// Type guards for error checking
export function isDatabaseError(error: unknown): error is DatabaseError {
    return error instanceof Error && error.name === 'DatabaseError';
}

export function isValidationError(error: unknown): error is ValidationError {
    return error instanceof Error && error.name === 'ValidationError';
}

export function isAuthError(error: unknown): error is AuthError {
    return error instanceof Error && error.name === 'AuthError';
}

export function isBusinessError(error: unknown): error is BusinessError {
    return error instanceof Error && error.name === 'BusinessError';
}

// Error factory functions
export function createDatabaseError(
    message: string,
    operation: string,
    options?: { table?: string; constraint?: string; code?: string; cause?: unknown }
): DatabaseError {
    const error = new Error(message) as DatabaseError;
    error.name = 'DatabaseError';
    error.operation = operation;
    error.table = options?.table;
    error.constraint = options?.constraint;
    error.code = options?.code;
    if (options?.cause) {
        error.cause = options.cause;
    }
    return error;
}

export function createValidationError(
    message: string,
    field: string,
    constraint: string,
    value?: unknown
): ValidationError {
    const error = new Error(message) as ValidationError;
    error.name = 'ValidationError';
    error.field = field;
    error.constraint = constraint;
    error.value = value;
    return error;
}

export function createAuthError(
    message: string,
    operation: string,
    options?: { userId?: string; provider?: string; cause?: unknown }
): AuthError {
    const error = new Error(message) as AuthError;
    error.name = 'AuthError';
    error.operation = operation;
    error.userId = options?.userId;
    error.provider = options?.provider;
    if (options?.cause) {
        error.cause = options.cause;
    }
    return error;
}

export function createBusinessError(
    message: string,
    code: string,
    context?: Record<string, unknown>
): BusinessError {
    const error = new Error(message) as BusinessError;
    error.name = 'BusinessError';
    error.code = code;
    error.context = context;
    return error;
}