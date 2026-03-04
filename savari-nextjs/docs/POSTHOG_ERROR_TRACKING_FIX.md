# PostHog Error Tracking Fix Guide

## Problem Description

Errors were showing in PostHog Activity feed but not appearing on the Error Tracking page. This is a common configuration issue.

## Root Causes Identified

1. **Wrong Event Type**: Errors were being captured as `'error_tracked'` custom events instead of `$exception` events
2. **PostHog Configuration**: Error tracking features were disabled in the PostHog provider
3. **Event Classification**: PostHog's Error Tracking page only shows `$exception` events, not custom error events

## Changes Made

### 1. Fixed Error Tracking Implementation

**File**: `src/lib/error-tracking.ts`

- Changed from `posthog.capture('error_tracked', fullContext)` to `posthog.captureException(error, fullContext)`
- Added enhanced helper function `capturePostHogException()` for consistent error capture
- **Session Replay Integration**: Automatically includes `session_replay_url` and `session_id` in error context
- All errors now include session replay links for better debugging
- This ensures errors appear as `$exception` events in PostHog

### 2. Updated PostHog Configuration

**File**: `src/components/providers/posthog-provider.tsx`

- Enabled error tracking by fixing autocapture configuration
- Added `defaults: '2025-05-24'` for proper initialization
- Re-enabled session recording (useful for error context)
- Maintained minimal configuration while enabling necessary features

### 3. Created Test Page

**File**: `src/app/test-posthog/page.tsx`

- Created comprehensive test page to verify error tracking
- Multiple test methods to validate different capture approaches
- Debug information to help troubleshoot issues

## How to Test the Fix

1. **Visit the Test Page**:
   ```
   http://localhost:3000/test-posthog
   ```

2. **Test Error Capture**:
   - Click "Test Direct PostHog captureException" 
   - Check browser console for logs
   - Verify the error appears in PostHog Activity
   - **Most importantly**: Check PostHog Error Tracking page

3. **Verify in PostHog**:
   - Go to PostHog → Activity: Should see `$exception` events
   - Go to PostHog → Error Tracking: Should see grouped issues

## Key Changes Summary

### Before (Issues):
```typescript
// ❌ Custom event - doesn't appear in Error Tracking
posthog.capture('error_tracked', errorContext);

// ❌ Error tracking disabled
autocapture: false,
disable_session_recording: true,
```

### After (Fixed):
```typescript
// ✅ Proper exception event - appears in Error Tracking
posthog.captureException(error, errorContext);

// ✅ Error tracking and session replay enabled
autocapture: {
  dom_event_allowlist: [], // Minimal autocapture but keeps error tracking
},
defaults: '2025-05-24',
disable_session_recording: false,
session_recording: {
  maskAllInputs: true,        // Privacy-first
  blockClass: 'ph-no-capture', // Block sensitive elements
  blockSelector: '[data-ph-no-capture]',
},
```

## Verification Checklist

### ✅ Error Tracking
- [ ] Errors appear in PostHog Activity as `$exception` events
- [ ] Errors appear in PostHog Error Tracking page as grouped issues
- [ ] Error stack traces are visible
- [ ] Error context and metadata are preserved
- [ ] No console errors in browser
- [ ] Test page functions correctly

### ✅ Session Replay Integration
- [ ] Session recordings are enabled (`disable_session_recording: false`)
- [ ] Errors include `session_replay_url` and `session_id` in context
- [ ] Session recordings are linked to errors in PostHog dashboard
- [ ] Privacy settings mask sensitive inputs (`maskAllInputs: true`)
- [ ] Session replay URLs are accessible for error debugging

## Additional Recommendations

### 1. Enable Exception Autocapture in PostHog

In your PostHog project settings:
1. Go to Error Tracking section
2. Enable "Exception autocapture"
3. This will catch unhandled errors automatically

### 2. Monitor Error Tracking Performance

- Check Error Tracking page regularly
- Set up alerts for critical errors
- Use session replay to debug error context

### 3. Source Maps (Optional)

For better error debugging, consider uploading source maps:
```bash
npm install @posthog/cli
posthog-cli sourcemap upload --directory ./path/to/assets
```

## Troubleshooting

### If errors still don't appear in Error Tracking:

1. **Check Event Type**: Verify events are `$exception` not custom events
2. **Verify Configuration**: Ensure PostHog is initialized with proper settings
3. **Check Project Settings**: Confirm error tracking is enabled in PostHog dashboard
4. **Browser Console**: Look for PostHog initialization or capture errors
5. **Network Tab**: Verify events are being sent to PostHog

### Common Issues:

- **Development vs Production**: Error tracking behavior may differ
- **Ad Blockers**: Can interfere with PostHog event capture
- **CSP Headers**: May block PostHog scripts
- **Environment Variables**: Verify POSTHOG keys are correctly set

## Support

If issues persist:
1. Use the test page to identify specific failure points
2. Check browser console for error messages
3. Verify PostHog project settings
4. Check network requests in developer tools

The fix ensures proper `$exception` event capture while maintaining minimal PostHog configuration for optimal performance. 