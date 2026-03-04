import { NextResponse } from "next/server";

export async function GET() {
    const headers = new Headers();
    headers.set("Content-Type", "text/csv");
    headers.set("Content-Disposition", "attachment; filename=jobs_vias_sample.csv");

    const csv = [
        "job_id,address,passengers,departure_date,arrival_date,latitude,longitude",
        "1,Pickup Stop A,2,2025-01-01T08:40:00Z,2025-01-01T08:45:00Z,51.5099,-0.1180",
        "1,Dropoff Stop B,2,2025-01-01T09:20:00Z,2025-01-01T09:25:00Z,51.4800,-0.1700",
    ].join("\n");

    return new NextResponse(csv, { headers });
} 