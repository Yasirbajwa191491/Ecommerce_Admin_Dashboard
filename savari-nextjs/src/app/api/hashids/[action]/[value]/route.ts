"use server";

import { NextResponse } from "next/server";
import { decodeId, encodeId } from "~/lib/utils/idHasher";

export async function GET(req: Request, { params }: { params: { action: string; value: string } }) {
    const { action, value } = params;
    try {
        if (action === "encode") {
            const num = parseInt(value, 10);
            if (Number.isNaN(num)) throw new Error("Value must be numeric for encode");
            return NextResponse.json({ result: encodeId(num) });
        }
        if (action === "decode") {
            const decoded = decodeId(value);
            return NextResponse.json({ result: decoded });
        }
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } catch (error) {
        return NextResponse.json({ error: (error as Error).message }, { status: 400 });
    }
} 