"use client";

import NextError from "next/error";
import { useEffect } from "react";
import { ErrorTracker } from "~/lib/error-tracking";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    // Track error with PostHog
    ErrorTracker.trackError(error, {
      errorBoundary: 'GlobalErrorBoundary',
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      metadata: {
        digest: error.digest,
        isGlobalError: true,
      },
    }, 'critical');

    // Log error to console in development

    // In production, you might want to send this to your error tracking service
    if (process.env.NODE_ENV === 'production') {
      console.error('Production error:', {
        message: error.message,
        stack: error.stack,
        digest: error.digest,
      });
    }
  }, [error]);

  return (
    <html>
      <body>
        {/* `NextError` is the default Next.js error page component. Its type
        definition requires a `statusCode` prop. However, since the App Router
        does not expose status codes for errors, we simply pass 0 to render a
        generic error message. */}
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
