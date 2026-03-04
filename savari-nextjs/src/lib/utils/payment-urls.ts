/**
 * Payment URL utilities
 * Handles URL generation for payment flows using environment variables
 */

/**
 * Gets the base URL for the application
 * Uses environment variables in order of preference for production
 */
export function getBaseUrl(): string {
  let url: string;

  // Server-side: use environment variables
  if (typeof window === 'undefined') {
    url = process.env.NEXT_PUBLIC_BASE_URL ||
      process.env.BETTER_AUTH_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      process.env.NEXTAUTH_URL ||
      process.env.VERCEL_URL ||
      'http://localhost:3000';
  } else {
    // Client-side: use public environment variable or fallback to window.location
    if (process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_APP_URL) {
      url = process.env.NEXT_PUBLIC_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || '';
    } else {
      // Fallback to current origin for development
      return window.location.origin;
    }
  }

  // Fix protocol if missing for production domains (same logic as getAuthBaseUrl)
  if (url && !url.startsWith('http') && url.includes('savari.io')) {
    return `https://${url}`;
  }

  return url;
}

/**
 * Generates a payment return URL for the current page or success page
 */
export function getPaymentReturnUrl(pathname?: string, useSuccessPage?: boolean): string {
  const baseUrl = getBaseUrl();

  if (useSuccessPage && typeof window !== 'undefined') {
    // Extract operator and invoice from current path for success page
    const currentPath = pathname || window.location.pathname;
    const pathMatch = currentPath.match(/\/customer\/payment\/([^\/]+)\/([^\/]+)/);

    if (pathMatch) {
      const [, operatorId, invoiceId] = pathMatch;
      return `${baseUrl}/customer/payment/${operatorId}/${invoiceId}/success`;
    }
  }

  const currentPath = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
  return `${baseUrl}${currentPath}`;
}

/**
 * Generates a payment success page URL
 */
export function getPaymentSuccessUrl(operatorId: string, invoiceId: string): string {
  const baseUrl = getBaseUrl();
  return `${baseUrl}/customer/payment/${operatorId}/${invoiceId}/success`;
} 