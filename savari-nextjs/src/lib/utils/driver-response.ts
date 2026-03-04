import { NextResponse } from "next/server";

export interface FieldError {
    field?: string;
    message: string;
}

export function ok<T extends object>(payload: T, status = 200) {
    return NextResponse.json(payload, { status });
}

export function fail(message: string, errors: string[] = [], status = 400) {
    return NextResponse.json({ message, errors }, { status });
} 