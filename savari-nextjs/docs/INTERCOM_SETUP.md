# Intercom Chat Widget Setup

This document explains how to set up and use the Intercom chat widget in the Savari TMS application using the official `@intercom/messenger-js-sdk` package.

## Environment Configuration

Add your Intercom App ID to your environment variables:

```bash
# .env or .env.local
NEXT_PUBLIC_INTERCOM_APP_ID=your_intercom_app_id_here
```

You can find your Intercom App ID in your Intercom dashboard under Settings > Installation.

## Package Used

This integration uses the official `@intercom/messenger-js-sdk` package, which provides:
- Automatic script loading and management
- Type safety for TypeScript projects
- Simplified API for initialization and updates
- Better error handling and reliability

## Features

The Intercom integration automatically:

### For Authenticated Users
- **User Identification**: Passes user ID, email, name, and email verification status
- **Operator Context**: Includes current operator information (ID, name, slug, plan)
- **User Role**: Tags users with their role (admin, member, etc.)
- **Operator Switching**: Updates context when users switch between operators
- **Custom Attributes**: 
  - `operator_id`: Current operator ID
  - `operator_name`: Current operator name
  - `operator_slug`: Current operator slug
  - `operator_plan`: Current operator plan (free, pro, enterprise, etc.)
  - `user_role`: User's role in the system
  - `email_verified`: Whether the user's email is verified

### For Anonymous Users
- **Anonymous Support**: Shows chat widget for non-authenticated visitors
- **Lead Capture**: Allows potential customers to contact support

### Automatic Tagging
Users are automatically tagged with:
- `operator:${operatorSlug}` - for operator identification
- `plan:${operatorPlan}` - for plan-based support
- `role:${userRole}` - for role-based assistance

## Usage

### Basic Usage
The chat widget loads automatically when users visit the application. A floating chat button will appear in the bottom right corner of all pages. No additional setup required.

### Floating Chat Button
The application includes a floating chat button (`FloatingChatButton`) that:
- Appears in the bottom right corner of all pages
- Only shows when Intercom is properly configured
- Has a hover tooltip: "Need help? Chat with us!"
- Includes smooth animations and hover effects
- Automatically tracks click events
- Works for both authenticated and anonymous users

Alternative button styles available:
- `FloatingChatButton` - Full-featured with tooltip and animations
- `SimpleFloatingChatButton` - Minimal version without animations
- `CompactFloatingChatButton` - Small, compact version

### Programmatic Control
Use the `IntercomAPI` utility for programmatic control:

```typescript
import { IntercomAPI } from "~/components/providers/intercom-provider";

// Show the messenger
IntercomAPI.show();

// Hide the messenger
IntercomAPI.hide();

// Show message list
IntercomAPI.showMessages();

// Show new message composer
IntercomAPI.showNewMessage();
IntercomAPI.showNewMessage("Pre-filled message");

// Track custom events
IntercomAPI.trackEvent("button_clicked", {
  button_name: "Contact Support",
  page: "dashboard"
});
```

### Example Component Usage

```typescript
"use client";

import { IntercomAPI } from "~/components/providers/intercom-provider";
import { Button } from "~/components/ui/button";

export function ContactSupportButton() {
  const handleContactSupport = () => {
    IntercomAPI.trackEvent("support_button_clicked", {
      location: "header",
      timestamp: new Date().toISOString(),
    });
    IntercomAPI.showNewMessage("I need help with...");
  };

  return (
    <Button onClick={handleContactSupport}>
      Contact Support
    </Button>
  );
}
```

### Customizing the Floating Button

To use a different floating button style, update `src/app/layout.tsx`:

```typescript
// Replace FloatingChatButton with any of these:
import { 
  FloatingChatButton,           // Default with animations
  SimpleFloatingChatButton,     // Minimal version
  CompactFloatingChatButton     // Small version
} from "~/components/features/shared/floating-chat-button";

// In your layout:
<SimpleFloatingChatButton />  // Use minimal version
```

To customize colors, edit the button classes in `floating-chat-button.tsx`:
```typescript
// Change from blue to green theme:
className="... bg-green-600 hover:bg-green-700 focus:ring-green-300"
```

## Technical Implementation

### Provider Integration
The `IntercomProvider` is integrated at two levels:

1. **Main Layout** (`src/app/layout.tsx`): For public pages and anonymous users
2. **TMS Layout** (`src/app/tms/layout.tsx`): For authenticated users with operator context

### Data Flow
1. **User Authentication**: When user logs in, Intercom boots with user data
2. **Operator Selection**: When user switches operators, Intercom updates with new context
3. **User Logout**: When user logs out, Intercom shuts down and resets

### Security & Privacy
- Only passes necessary user information to Intercom
- Operator context ensures proper data segregation
- Automatic cleanup on logout
- No sensitive data passed to Intercom

## Troubleshooting

### Chat Widget Not Appearing
1. **Check App ID Configuration**:
   - Ensure `NEXT_PUBLIC_INTERCOM_APP_ID` is set in your `.env.local` file
   - Verify the App ID is not the placeholder value `your_intercom_app_id_here`
   - Restart your development server after adding the App ID

2. **Verify App ID**:
   - Go to your Intercom dashboard → Settings → Installation
   - Copy the exact App ID (usually 8-10 characters)
   - Ensure there are no extra spaces or characters

3. **Check Browser Console**:
   - Look for `✅ Intercom: Initialized successfully` message
   - Check for any error messages starting with `❌ Intercom:`

### Common Issues

1. **"App ID not configured" warning**:
   - Solution: Add your actual App ID to `.env.local` and restart the server

2. **Button appears but chat doesn't open**:
   - Check your network connection
   - Disable ad blockers or privacy extensions that might block Intercom
   - Check if your firewall allows connections to intercom.io

3. **User data not showing in Intercom**:
   - Ensure user is properly authenticated
   - Check that operator context is available
   - Look for `✅ Intercom: User data loaded` in console

### Testing Your Setup
1. **Verify App ID**: Visit your Intercom dashboard → Settings → Installation
2. **Check Environment**: Ensure you restarted your dev server after adding the App ID
3. **Test Locally**: The floating chat button should appear in the bottom right
4. **Verify Logs**: Look for Intercom success messages in browser console

### Console Log Messages
- ✅ `Intercom: Initialized successfully` - Package loaded correctly
- ✅ `Intercom: User data loaded` - User successfully identified
- ✅ `Intercom: Updated with new operator context` - Operator switch successful
- ⚠️ `Intercom: App ID not configured` - Need to set environment variable

## Best Practices

1. **Event Tracking**: Use meaningful event names and include relevant metadata
2. **Custom Messages**: Pre-fill message composer with context when possible
3. **Support Escalation**: Use operator and plan tags for proper routing
4. **Performance**: The widget loads asynchronously and doesn't block page rendering

## Integration Points

The Intercom provider integrates with:
- **Auth System**: For user identification and authentication state
- **Operator System**: For multi-tenant context
- **Error Boundary**: Wrapped in error boundaries for reliability
- **PostHog**: Complementary analytics (both can coexist) 