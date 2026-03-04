import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

// Rate limiting map - in production, use Redis or similar
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

function getRateLimitKey(request: NextRequest, sessionCookie?: string | null): string {
    // Use session if available, otherwise IP
    if (sessionCookie) {
        return `session:${sessionCookie}`;
    }

    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded ? forwarded.split(/, /)[0] : "unknown";
    return `ip:${ip}`;
}

function checkRateLimit(key: string, limit = 100, windowMs = 60000): boolean {
    const now = Date.now();
    const entry = rateLimitMap.get(key);

    if (!entry || now > entry.resetTime) {
        rateLimitMap.set(key, { count: 1, resetTime: now + windowMs });
        return true;
    }

    if (entry.count >= limit) {
        return false;
    }

    entry.count++;
    return true;
}

async function validateSession(sessionCookie: string): Promise<boolean> {
    try {
        // In production, we can make a quick validation call to our auth endpoint
        // For now, we'll do basic validation on the cookie format
        if (!sessionCookie || sessionCookie.length < 10) {
            return false;
        }

        // Additional validation can be added here if needed
        // For example, decode and check expiry
        return true;
    } catch (error) {
        return false;
    }
}

export async function middleware(request: NextRequest) {
    // Skip auth check for public routes
    const publicRoutes = ['/login', '/signup', '/forgot-password', '/reset-password', '/', '/api/auth', '/customer', '/admin'];
    const isPublicRoute = publicRoutes.some(route => request.nextUrl.pathname.startsWith(route));

    // Only get session cookie if not a public route to avoid auth API calls during build
    const sessionCookie = isPublicRoute ? null : getSessionCookie(request);

    // Static assets should also be allowed
    const isStaticAsset = request.nextUrl.pathname.startsWith('/_next/') ||
        request.nextUrl.pathname.startsWith('/favicon') ||
        request.nextUrl.pathname.match(/\.(jpg|jpeg|png|gif|svg|ico|css|js|woff|woff2|ttf|eot)$/);

    if (isStaticAsset) {
        return NextResponse.next();
    }

    // Enhanced authentication check - temporarily disabled to fix auth flow
    if (!isPublicRoute) {
        if (!sessionCookie) {
            // Don't redirect - let the app handle auth state
        } else {
            // Validate session format (basic check)
            const isValidSession = await validateSession(sessionCookie);
            if (!isValidSession) {
                // Don't redirect - let the app handle auth state
            }
        }
    }

    const requestId = crypto.randomUUID();
    const response = NextResponse.next();

    // Add request ID for tracking
    response.headers.set('x-request-id', requestId);

    // Comprehensive security headers for all requests
    response.headers.set('X-Content-Type-Options', 'nosniff');
    response.headers.set('X-Frame-Options', 'DENY');
    response.headers.set('X-XSS-Protection', '1; mode=block');
    response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.headers.set('X-DNS-Prefetch-Control', 'off');
    response.headers.set('X-Download-Options', 'noopen');
    response.headers.set('X-Permitted-Cross-Domain-Policies', 'none');

    // Content Security Policy (adjust based on your needs)
    // const csp = [
    //     "default-src 'self'",
    //     "script-src 'self' 'unsafe-eval' 'unsafe-inline' blob:", // Allow blob URLs for Mapbox workers
    //     "style-src 'self' 'unsafe-inline'",
    //     "img-src 'self' data: blob: https://api.mapbox.com https://*.mapbox.com", // Allow Mapbox tiles
    //     "font-src 'self'",
    //     "connect-src 'self' https://api.placekit.co https://api.mapbox.com https://*.mapbox.com", // Allow Mapbox API calls
    //     "worker-src 'self' blob:", // Allow web workers from blob URLs for Mapbox
    //     "frame-ancestors 'none'"
    // ].join('; ');
    // response.headers.set('Content-Security-Policy', csp);

    // Updated Content Security Policy with complete Intercom domains (based on official Intercom CSP docs)
    const csp = [
        "default-src 'self'",
        "script-src 'self' 'unsafe-eval' 'unsafe-inline' blob: https://js.stripe.com https://js.stripe.com/* https://app.intercom.io https://widget.intercom.io https://js.intercomcdn.com https://*.intercom.io https://*.intercomassets.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com https://api.mapbox.com https://*.tiles.mapbox.com https://events.mapbox.com",
        "style-src 'self' 'unsafe-inline' https://widget.intercom.io https://*.intercom.io https://*.intercomassets.com https://fonts.intercomcdn.com",

        // Complete img-src with all Intercom domains + GIF providers + existing domains + Google Maps
        "img-src 'self' data: blob: https://api.mapbox.com https://*.mapbox.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com https://*.uploadthing.com https://utfs.io https://js.intercomcdn.com https://static.intercomassets.com https://downloads.intercomcdn.com https://downloads.intercomcdn.eu https://downloads.au.intercomcdn.com https://uploads.intercomusercontent.com https://gifs.intercomcdn.com https://video-messages.intercomcdn.com https://messenger-apps.intercom.io https://messenger-apps.eu.intercom.io https://messenger-apps.au.intercom.io https://*.intercom-attachments-1.com https://*.intercom-attachments.eu https://*.au.intercom-attachments.com https://*.intercom-attachments-2.com https://*.intercom-attachments-3.com https://*.intercom-attachments-4.com https://*.intercom-attachments-5.com https://*.intercom-attachments-6.com https://*.intercom-attachments-7.com https://*.intercom-attachments-8.com https://*.intercom-attachments-9.com https://static.intercomassets.eu https://static.au.intercomassets.com https://*.intercom.io https://*.intercomassets.com https://media.giphy.com https://i.giphy.com https://media1.giphy.com https://media2.giphy.com https://media3.giphy.com https://media4.giphy.com https://*.tenor.com https://c.tenor.com https://media.tenor.com",

        "font-src 'self' https://js.intercomcdn.com https://fonts.intercomcdn.com https://*.intercom.io https://*.intercomassets.com",

        // Complete connect-src with all regional Intercom APIs + websockets + existing domains + Google Maps + Liveblocks
        "connect-src 'self' blob: https://api.placekit.co https://api.mapbox.com https://*.mapbox.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com https://*.uploadthing.com https://*.ingest.uploadthing.com https://utfs.io https://via.intercom.io https://api.intercom.io https://api.au.intercom.io https://api.eu.intercom.io https://api-iam.intercom.io https://api-iam.eu.intercom.io https://api-iam.au.intercom.io https://api-ping.intercom.io https://*.intercom-messenger.com wss://*.intercom-messenger.com https://nexus-websocket-a.intercom.io wss://nexus-websocket-a.intercom.io https://nexus-websocket-b.intercom.io wss://nexus-websocket-b.intercom.io https://nexus-europe-websocket.intercom.io wss://nexus-europe-websocket.intercom.io https://nexus-australia-websocket.intercom.io wss://nexus-australia-websocket.intercom.io https://uploads.intercomcdn.com https://uploads.intercomcdn.eu https://uploads.au.intercomcdn.com https://uploads.eu.intercomcdn.com https://uploads.intercomusercontent.com https://*.intercom.io wss://*.intercom.io https://*.intercomassets.com https://api.giphy.com https://tenor.googleapis.com https://g.tenor.com https://api.liveblocks.io wss://api.liveblocks.io",

        // Add media-src directive for video messages
        "media-src 'self' blob: https://js.intercomcdn.com https://downloads.intercomcdn.com https://downloads.intercomcdn.eu https://downloads.au.intercomcdn.com",

        "worker-src 'self' blob:",

        // Complete frame-src and child-src with video platforms
        "frame-src 'self' blob: https://js.stripe.com https://utfs.io https://widget.intercom.io https://*.intercom.io https://*.intercomassets.com https://intercom-sheets.com https://www.intercom-reporting.com https://www.youtube.com https://player.vimeo.com https://fast.wistia.net",
        "child-src 'self' blob: https://js.stripe.com https://utfs.io https://widget.intercom.io https://*.intercom.io https://*.intercomassets.com https://intercom-sheets.com https://www.intercom-reporting.com https://www.youtube.com https://player.vimeo.com https://fast.wistia.net",

        // Add form-action for Intercom forms
        "form-action 'self' https://intercom.help https://api-iam.intercom.io https://api-iam.eu.intercom.io https://api-iam.au.intercom.io",

        "object-src 'self' https://utfs.io",
        "frame-ancestors 'none'"
    ].join('; ');
    response.headers.set('Content-Security-Policy', csp);


    // API-specific security and rate limiting
    if (request.nextUrl.pathname.startsWith('/api/')) {
        // Rate limiting for API routes
        const rateLimitKey = getRateLimitKey(request, sessionCookie);

        if (!checkRateLimit(rateLimitKey)) {
            return new NextResponse(
                JSON.stringify({
                    error: 'Too many requests',
                    message: 'Rate limit exceeded. Please try again later.',
                    requestId
                }),
                {
                    status: 429,
                    headers: {
                        'Content-Type': 'application/json',
                        'Retry-After': '60',
                        'x-request-id': requestId
                    }
                }
            );
        }

        // CORS headers for API routes
        const origin = request.headers.get('origin');
        const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') ?? ['http://localhost:3000', 'http://localhost:3001'];

        if (origin && (allowedOrigins.includes(origin) || process.env.NODE_ENV === 'development')) {
            response.headers.set('Access-Control-Allow-Origin', origin);
        }

        response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
        response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-request-id');
        response.headers.set('Access-Control-Allow-Credentials', 'true');
        response.headers.set('Access-Control-Max-Age', '86400');

        // API-specific security headers
        response.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        response.headers.set('Pragma', 'no-cache');
        response.headers.set('Expires', '0');
        response.headers.set('Surrogate-Control', 'no-store');

        // Handle preflight requests
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 200, headers: response.headers });
        }
    }

    return response;
}

export const config = {
    matcher: [
        '/api/:path*',
        '/((?!_next/static|_next/image|favicon.ico|.*\\.svg|.*\\.png|.*\\.jpg|.*\\.jpeg).*)',
    ]
};