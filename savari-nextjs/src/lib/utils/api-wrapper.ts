import { type NextRequest, NextResponse } from "next/server";
import { getCurrentOperatorIdForUser } from "~/server/services/require-user";

export interface ApiContext {
    operatorId: string;
    requestId: string;
}

export type ApiHandler = (
    request: NextRequest,
    context: ApiContext
) => Promise<NextResponse> | NextResponse;

export interface ApiWrapperOptions {
    requireAuth?: boolean;
    allowedMethods?: string[];
}

/**
 * Wraps API route handlers with common functionality:
 * - Authentication and operator context
 * - Method validation
 * - Error handling
 * - Consistent response format
 */
export function withApiWrapper(
    handler: ApiHandler,
    options: ApiWrapperOptions = {}
) {
    const { requireAuth = true, allowedMethods } = options;

    return async function wrappedHandler(request: NextRequest): Promise<NextResponse> {
        const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

        try {
            // Method validation
            if (allowedMethods && !allowedMethods.includes(request.method)) {
                return NextResponse.json(
                    {
                        error: 'Method not allowed',
                        message: `Method ${request.method} is not allowed for this endpoint`,
                        requestId,
                        allowedMethods
                    },
                    {
                        status: 405,
                        headers: {
                            'Allow': allowedMethods.join(', '),
                            'x-request-id': requestId
                        }
                    }
                );
            }

            let operatorId = '';

            // Authentication and operator context
            if (requireAuth) {
                try {
                    const result = await getCurrentOperatorIdForUser();
                    if (!result) {
                        return NextResponse.json(
                            {
                                error: 'Unauthorized',
                                message: 'Valid operator context required',
                                requestId
                            },
                            {
                                status: 401,
                                headers: { 'x-request-id': requestId }
                            }
                        );
                    }
                    operatorId = result;
                } catch (authError) {
                    return NextResponse.json(
                        {
                            error: 'Authentication failed',
                            message: 'Unable to authenticate request',
                            requestId
                        },
                        {
                            status: 401,
                            headers: { 'x-request-id': requestId }
                        }
                    );
                }
            }

            // Call the actual handler
            const context: ApiContext = { operatorId, requestId };
            const response = await handler(request, context);

            // Ensure response has request ID
            if (response instanceof NextResponse) {
                response.headers.set('x-request-id', requestId);
            }

            return response;

        } catch (error) {

            return NextResponse.json(
                {
                    error: 'Internal server error',
                    message: 'An unexpected error occurred',
                    requestId
                },
                {
                    status: 500,
                    headers: { 'x-request-id': requestId }
                }
            );
        }
    };
}

/**
 * Helper function to create consistent success responses
 */
export function createSuccessResponse<T>(
    data: T,
    requestId: string,
    status = 200
): NextResponse<{ data: T; requestId: string }> {
    return NextResponse.json(
        { data, requestId },
        {
            status,
            headers: { 'x-request-id': requestId }
        }
    );
}

/**
 * Helper function to create consistent error responses
 */
export function createErrorResponse(
    error: string,
    message: string,
    requestId: string,
    status = 400
): NextResponse<{ error: string; message: string; requestId: string }> {
    return NextResponse.json(
        { error, message, requestId },
        {
            status,
            headers: { 'x-request-id': requestId }
        }
    );
} 