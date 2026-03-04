import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { createOperatorHash, isValidUuid } from "~/lib/utils/idHasher";

const generateHashSchema = z.object({
    operatorId: z.string().min(1, "Operator ID is required"),
});

export async function POST(request: NextRequest) {
    const requestId = crypto.randomUUID();

    try {
        const body = await request.json();
        const validatedData = generateHashSchema.parse(body);

        const { operatorId } = validatedData;

        // Validate UUID format
        if (!isValidUuid(operatorId)) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Invalid operator ID format",
                    message: "Operator ID must be a valid UUID",
                    requestId,
                },
                { status: 400 }
            );
        }

        // Verify the operator exists
        const [operatorData] = await db
            .select({
                id: operator.id,
                name: operator.name,
            })
            .from(operator)
            .where(eq(operator.id, operatorId))
            .limit(1);

        if (!operatorData) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Operator not found",
                    message: "The specified operator does not exist",
                    requestId,
                },
                { status: 404 }
            );
        }

        // Generate the hash for the operator ID
        const hashedOperatorId = createOperatorHash(operatorId);

        // Create example cURL command
        const exampleCurl = `curl -X POST https://your-domain.com/api/public/jobs \\
  -H "Content-Type: application/json" \\
  -H "x-operator-hash: ${hashedOperatorId}" \\
  -d '{
    "customerName": "John Doe",
    "customerEmail": "john.doe@example.com",
    "journeys": [
      {
        "collection": {
          "name": "Home",
          "firstLineAddress": "123 Main Street"
        },
        "destination": {
          "name": "Airport",
          "firstLineAddress": "Airport Terminal"
        }
      }
    ]
  }'`;

        return NextResponse.json(
            {
                success: true,
                data: {
                    operatorId: operatorData.id,
                    operatorName: operatorData.name,
                    hashedOperatorId,
                    usage: {
                        header: "x-operator-hash",
                        value: hashedOperatorId,
                        example: exampleCurl,
                    },
                },
                requestId,
            },
            { status: 200 }
        );

    } catch (error) {

        if (error instanceof z.ZodError) {
            const validationErrors = error.errors.map(err =>
                `${err.path.join('.')}: ${err.message}`
            ).join(', ');

            return NextResponse.json(
                {
                    success: false,
                    error: "Validation failed",
                    message: validationErrors,
                    requestId,
                },
                { status: 400 }
            );
        }

        return NextResponse.json(
            {
                success: false,
                error: "Internal server error",
                message: "An unexpected error occurred while generating the operator hash",
                requestId,
            },
            { status: 500 }
        );
    }
}

// Handle unsupported methods
export async function GET() {
    return NextResponse.json(
        {
            success: false,
            error: "Method not allowed",
            message: "GET method is not supported for this endpoint",
        },
        { status: 405 }
    );
}

export async function PUT() {
    return NextResponse.json(
        {
            success: false,
            error: "Method not allowed",
            message: "PUT method is not supported for this endpoint",
        },
        { status: 405 }
    );
}

export async function DELETE() {
    return NextResponse.json(
        {
            success: false,
            error: "Method not allowed",
            message: "DELETE method is not supported for this endpoint",
        },
        { status: 405 }
    );
} 