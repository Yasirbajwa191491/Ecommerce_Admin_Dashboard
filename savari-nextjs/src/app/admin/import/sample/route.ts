import { NextResponse } from "next/server";

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const operatorId = searchParams.get("operatorId") ?? "OPERATOR_ID";

    const headers = new Headers();
    headers.set("Content-Type", "text/csv");
    headers.set("Content-Disposition", "attachment; filename=customer_import_sample.csv");

    const csv = [
        "first_name,last_name,email,phone,address_line1,city,postcode,country,notes,operator_id",
        `John,Doe,john@example.com,+441234567890,221B Baker Street,London,NW16XE,GB,Note about customer,${operatorId}`,
    ].join("\n");

    return new NextResponse(csv, { headers });
} 