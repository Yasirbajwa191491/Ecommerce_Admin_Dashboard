import posthog from 'posthog-js';

export { posthog };

// Check if PostHog is properly initialized
export const isPostHogInitialized = () => {
  if (typeof window === 'undefined') return false;
  return posthog && posthog.config && posthog.config.api_host;
};

// Helper function to safely capture events
export const captureEvent = (eventName: string, properties?: Record<string, any>) => {
  if (typeof window !== 'undefined' && isPostHogInitialized()) {
    try {
      posthog.capture(eventName, properties);
    } catch (error) {
    }
  } else if (process.env.NODE_ENV === 'development') {
  }
};

// Helper function to identify users
export const identifyUser = (userId: string, properties?: Record<string, any>) => {
  if (typeof window !== 'undefined' && isPostHogInitialized()) {
    try {
      posthog.identify(userId, properties);
    } catch (error) {
    }
  } else if (process.env.NODE_ENV === 'development') {
  }
};

// Helper function to reset user identity (on logout)
export const resetUser = () => {
  if (typeof window !== 'undefined' && isPostHogInitialized()) {
    try {
      posthog.reset();
    } catch (error) {
    }
  } else if (process.env.NODE_ENV === 'development') {
  }
};

// Helper function to capture page views
export const capturePageView = (path?: string) => {
  if (typeof window !== 'undefined' && isPostHogInitialized()) {
    try {
      posthog.capture('$pageview', {
        $current_url: path || window.location.href,
      });
    } catch (error) {
    }
  } else if (process.env.NODE_ENV === 'development') {
  }
};
