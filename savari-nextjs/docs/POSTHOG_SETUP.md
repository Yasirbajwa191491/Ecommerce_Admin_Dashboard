# PostHog Analytics Setup

PostHog has been integrated into your Savari TMS application for comprehensive user analytics and behavior tracking.

## Environment Variables

Add these environment variables to your `.env` file:

```bash
# PostHog Analytics (optional)
NEXT_PUBLIC_POSTHOG_KEY=your_posthog_project_key_here
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

### Getting Your PostHog Key

1. Sign up at [PostHog](https://posthog.com)
2. Create a new project
3. Copy your Project API Key from Project Settings
4. Add it to your environment variables

## Features Implemented

### ✅ User Identification
- Automatically identifies users when they sign in
- Tracks user properties: email, name, role, email verification status
- Includes operator context: active operator, plan, total operators
- Resets identity on sign out

### ✅ Operator Context Tracking
- Tracks when users switch between operators
- Includes operator metadata in all events
- Automatically updates user properties when operator changes

### ✅ Event Tracking Infrastructure
- Custom `usePostHogEvents` hook for easy event tracking
- Predefined tracking functions for common actions:
  - Page views
  - User actions
  - Business events
  - Feature usage
  - Navigation
  - Data operations
  - Errors

### ✅ Built-in Events
- `operator_switched` - When users switch operators
- `operator_switch_failed` - When operator switching fails
- User identification with comprehensive properties

## Usage Examples

### Basic Event Tracking

```typescript
import { usePostHogEvents } from '~/hooks/use-posthog-events';

function MyComponent() {
    const { trackUserAction, trackFeatureUsage } = usePostHogEvents();
    
    const handleButtonClick = () => {
        trackUserAction('click', 'create_customer_button');
    };
    
    const handleFeatureUse = () => {
        trackFeatureUsage('customer_management', 'create_new_customer', {
            customerType: 'business',
            source: 'dashboard'
        });
    };
}
```

### Page View Tracking

```typescript
import { usePostHogEvents } from '~/hooks/use-posthog-events';

function DashboardPage() {
    const { trackPageView } = usePostHogEvents();
    
    useEffect(() => {
        trackPageView('dashboard', {
            section: 'main',
            hasActiveOperator: !!activeOperator
        });
    }, []);
}
```

### Data Operation Tracking

```typescript
import { usePostHogEvents } from '~/hooks/use-posthog-events';

function CustomerForm() {
    const { trackDataOperation } = usePostHogEvents();
    
    const handleSubmit = async (data) => {
        try {
            await createCustomer(data);
            trackDataOperation('create', 'customer', {
                customerType: data.type,
                source: 'form'
            });
        } catch (error) {
            trackError('customer_creation_failed', 'form_submission', {
                error: error.message
            });
        }
    };
}
```

## Configuration Options

The PostHog provider is configured with:

- **Person Profiles**: `identified_only` - Only tracks identified users
- **Capture Pageview**: `false` - Manual pageview tracking for better control
- **Autocapture**: `false` - Disabled for better performance and privacy
- **Session Recording**: Disabled in development

## Privacy & Performance

- Only identified users are tracked (respects user privacy)
- Manual event capture ensures only relevant events are tracked
- Session recording disabled in development
- Comprehensive logging in development for debugging

## Next Steps

1. Add your PostHog API key to environment variables
2. Add page view tracking to main pages
3. Add business event tracking to key user flows
4. Monitor analytics in PostHog dashboard

## Monitoring Key Metrics

Consider tracking these important business metrics:

- **User Engagement**: Page views, feature usage, session duration
- **Operator Management**: Operator switches, operator creation, user invitations
- **Business Operations**: Customer creation, driver management, vehicle tracking
- **Performance**: Error rates, slow operations, user frustration events
- **Product Adoption**: Feature adoption rates, onboarding completion 