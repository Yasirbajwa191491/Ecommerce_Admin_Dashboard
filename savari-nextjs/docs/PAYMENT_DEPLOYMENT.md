# Payment Deployment Configuration

This document outlines the proper configuration required for Stripe payment redirects in different environments.

## Environment Variables

### Required Variables

For payments to work correctly in production, you must set the appropriate URL environment variables:

```bash
# Option 1: Use BETTER_AUTH_URL (recommended)
BETTER_AUTH_URL="https://yourdomain.com"

# Option 2: Use NEXT_PUBLIC_APP_URL for client-side usage
NEXT_PUBLIC_APP_URL="https://yourdomain.com"

# Option 3: Use NEXTAUTH_URL (legacy)
NEXTAUTH_URL="https://yourdomain.com"
```

### Environment-Specific Configuration

#### Development
```bash
BETTER_AUTH_URL="http://localhost:3000"
# or if running on a different port
BETTER_AUTH_URL="http://localhost:3001"
```

#### Staging
```bash
BETTER_AUTH_URL="https://staging.yourdomain.com"
```

#### Production
```bash
BETTER_AUTH_URL="https://yourdomain.com"
NEXT_PUBLIC_APP_URL="https://yourdomain.com"
```

### Vercel Deployment

If deploying to Vercel, you can also use:
```bash
VERCEL_URL=automatically_set_by_vercel
```

The payment system will automatically fall back to VERCEL_URL if other variables are not set.

## How Payment Redirects Work

The payment system uses the following priority order for determining redirect URLs:

1. **Server-side (preferred):**
   - `BETTER_AUTH_URL`
   - `NEXT_PUBLIC_APP_URL`
   - `NEXTAUTH_URL`
   - `VERCEL_URL`
   - Fallback: `http://localhost:3000`

2. **Client-side:**
   - `NEXT_PUBLIC_APP_URL`
   - Fallback: `window.location.origin`

## Features

### Stripe Payment Redirects

- ✅ After successful payment, users are redirected to a dedicated success page
- ✅ Uses environment variables for proper domain configuration
- ✅ Works in all environments (development, staging, production)

### Success Page

Users are redirected to: `/customer/payment/{operatorId}/{invoiceId}/success`

This page includes:
- Payment confirmation
- Invoice details
- Next steps information
- Print receipt option
- Contact information

## Troubleshooting

### Common Issues

1. **Redirecting to localhost in production:**
   - Ensure `BETTER_AUTH_URL` or `NEXT_PUBLIC_APP_URL` is set correctly
   - Check that the environment variable is accessible to your deployment platform

2. **Payment success not detected:**
   - Verify that the success page exists at `/customer/payment/{operatorId}/{invoiceId}/success`
   - Check browser console for any JavaScript errors

3. **Environment variable not loaded:**
   - Restart your development server after adding new environment variables
   - For production, redeploy your application after updating environment variables

### Testing

To test payment redirects in development:

1. Set `BETTER_AUTH_URL="http://localhost:3001"` (or your dev port)
2. Start the development server: `bun run dev`
3. Complete a test payment
4. Verify redirection goes to the correct success page

## Security Considerations

- Always use HTTPS for production URLs
- Ensure environment variables are properly secured in your deployment platform
- Never commit actual production URLs to version control
- Use separate environment variables for different environments (dev, staging, prod)

## Related Files

- `src/lib/utils/payment-urls.ts` - Payment URL utility functions
- `src/app/customer/payment/[operatorId]/[invoice]/success/page.tsx` - Success page
- `src/app/customer/payment/[operatorId]/[invoice]/page.tsx` - Payment page
- `src/app/customer/payment/[operatorId]/[invoice]/unified/page.tsx` - Unified payment page 