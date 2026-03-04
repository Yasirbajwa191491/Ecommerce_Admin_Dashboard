import { NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
    // Get the current domain from the request headers
    const host = request.headers.get('host');
    const protocol = request.headers.get('x-forwarded-proto') || 'https';

    // Construct the dynamic URL based on the current request
    const dynamicUrl = `${protocol}://${host}`;

    // Fallback to environment variable if available, otherwise use dynamic URL
    const authUrl = process.env.BETTER_AUTH_URL || dynamicUrl;

    return Response.json({
        url: authUrl
    });
}