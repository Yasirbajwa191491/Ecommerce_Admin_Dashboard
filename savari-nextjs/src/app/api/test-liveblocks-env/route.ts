import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
    const hasSecretKey = !!process.env.LIVEBLOCKS_SECRET_KEY;
    const hasPublishableKey = !!process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLISHABLE_KEY || !!process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY;

    return new Response(JSON.stringify({
        hasSecretKey,
        hasPublishableKey,
        secretKeyLength: process.env.LIVEBLOCKS_SECRET_KEY?.length || 0,
        publishableKeyLength: (process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY)?.length || 0,
        publishableKeyName: process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLISHABLE_KEY ? 'NEXT_PUBLIC_LIVEBLOCKS_PUBLISHABLE_KEY' :
            process.env.NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY ? 'NEXT_PUBLIC_LIVEBLOCKS_PUBLIC_KEY' : 'none',
    }), {
        headers: {
            'Content-Type': 'application/json',
        },
    });
} 