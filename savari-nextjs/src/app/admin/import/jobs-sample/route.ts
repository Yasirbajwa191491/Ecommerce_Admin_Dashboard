import { NextResponse } from "next/server";

export async function GET(request: Request) {
    // No operator specific columns needed yet

    const headers = new Headers();
    headers.set("Content-Type", "text/csv");
    headers.set("Content-Disposition", "attachment; filename=jobs_import_sample.csv");

    const csv = [
        [
            "job_id",
            "customer_email",
            "quote_status",
            "booking_status",
            "job_date",
            "type",
            "source",
            "total_Price",
            "notes",
            "flight_number",
            "collection_name",
            "collection_latitude",
            "collection_longitude",
            "collection_departure_date",
            "collection_arrival_date",
            "collection_passengers",
            "destination_name",
            "destination_latitude",
            "destination_longitude",
            "destination_departure_date",
            "destination_arrival_date",
            "destination_passengers",
            "price",
            "vat",
            "vatType",
            "movement_total_price"
        ].join(','),
        [
            "1",
            "john@example.com",
            "New",
            "New",
            "2025-01-01T09:00:00Z",
            "Quote",
            "Example Website",
            "10000",
            "Note about job",
            "",
            "Origin Address",
            "51.5074",
            "-0.1278",
            "2025-01-01T08:30:00Z",
            "2025-01-01T08:45:00Z",
            "2",
            "Destination Address",
            "51.4826",
            "-0.1662",
            "2025-01-01T09:15:00Z",
            "2025-01-01T09:30:00Z",
            "2",
            "9000",
            "20",
            "standard",
            "11000"
        ].join(',')
    ].join("\n");

    return new NextResponse(csv, { headers });
} 