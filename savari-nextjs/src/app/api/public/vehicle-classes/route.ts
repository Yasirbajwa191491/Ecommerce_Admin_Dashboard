import { and, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "~/db/drizzle";
import { operator } from "~/db/schema/auth-schema";
import { vehicleClasses } from "~/db/schema/vehicle-classes-schema";
import { createOperatorHash, isValidUuid } from "~/lib/utils/idHasher";

export async function GET(request: NextRequest) {
    const requestId = crypto.randomUUID();

    try {
        // Get the hashed operator ID from headers
        const hashedOperatorId = request.headers.get("x-operator-hash");

        if (!hashedOperatorId) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Missing operator hash",
                    message: "x-operator-hash header is required",
                    requestId,
                },
                { status: 401 }
            );
        }

        // Validate UUID format for the hash
        if (!isValidUuid(hashedOperatorId) && hashedOperatorId.length !== 16) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Invalid operator hash format",
                    message: "Operator hash must be a valid 16-character hash",
                    requestId,
                },
                { status: 401 }
            );
        }

        let operatorId: string;

        // Find the operator whose ID hash matches the provided hash
        const allOperators = await db
            .select({
                id: operator.id,
                name: operator.name,
            })
            .from(operator);

        const matchingOperator = allOperators.find(op => {
            const operatorHash = createOperatorHash(op.id);
            return operatorHash === hashedOperatorId;
        });

        if (!matchingOperator) {
            return NextResponse.json(
                {
                    success: false,
                    error: "Invalid operator hash",
                    message: "The provided operator hash is invalid or operator not found",
                    requestId,
                },
                { status: 401 }
            );
        }

        operatorId = matchingOperator.id;

        // Get vehicle classes for the operator
        const vehicleClassList = await db
            .select({
                id: vehicleClasses.id,
                name: vehicleClasses.name,
                description: vehicleClasses.description,
            })
            .from(vehicleClasses)
            .where(and(
                eq(vehicleClasses.operatorId, operatorId),
                isNull(vehicleClasses.deletedAt)
            ))
            .orderBy(vehicleClasses.position, vehicleClasses.name);

        return NextResponse.json(
            {
                success: true,
                data: vehicleClassList,
                requestId,
            },
            { status: 200 }
        );
    } catch (error) {

        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "An unexpected error occurred",
                message: "Failed to fetch vehicle classes",
                requestId,
            },
            { status: 500 }
        );
    }
}

export async function POST() {
    return NextResponse.json(
        {
            success: false,
            error: "Method not allowed",
            message: "POST method is not supported for this endpoint",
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