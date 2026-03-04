// app/api/manage-files/route.ts
import { NextResponse } from "next/server";
import { UTApi } from "uploadthing/server";
import { auth } from "~/lib/auth/auth";

export async function GET(request: Request) {
    const session = await auth.api.getSession({
        headers: new Headers(request.headers),
    });

    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const utapi = new UTApi();

    try {
        const files = await utapi.listFiles();
        return NextResponse.json(files);
    } catch (error) {
        return NextResponse.json(
            { error: "Failed to list files" },
            { status: 500 }
        );
    }
}

export async function DELETE(request: Request) {
    const session = await auth.api.getSession({
        headers: new Headers(request.headers),
    });

    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { fileKeys } = await request.json();
    const utapi = new UTApi();

    try {
        await utapi.deleteFiles(fileKeys);
        return NextResponse.json({ success: true });
    } catch (error) {
        return NextResponse.json(
            { error: "Failed to delete files" },
            { status: 500 }
        );
    }
}