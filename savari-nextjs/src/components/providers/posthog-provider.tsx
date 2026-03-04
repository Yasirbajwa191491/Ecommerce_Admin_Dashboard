"use client";

import { PostHogProvider as PHProvider } from 'posthog-js/react';
import { useEffect, useState } from 'react';
import { env } from '~/env';
import { posthog } from '~/lib/posthog';

interface PostHogProviderProps {
  children: React.ReactNode;
}

export function PostHogProvider({ children }: PostHogProviderProps) {
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    // Only initialize PostHog if we have a key and we're on the client
    if (typeof window !== 'undefined' && env.NEXT_PUBLIC_POSTHOG_KEY) {
      try {
        // PostHog configuration optimized for error tracking and session replay
        posthog.init(env.NEXT_PUBLIC_POSTHOG_KEY, {
          api_host: '/ingest', // Use proxy instead of direct external calls
          ui_host: env.NEXT_PUBLIC_POSTHOG_HOST,
          defaults: '2025-05-24', // Configuration defaults for proper initialization

          // Core settings
          person_profiles: 'identified_only',
          capture_pageview: false,
          capture_pageleave: false,

          // Enable error tracking (critical for error tracking page)
          autocapture: {
            dom_event_allowlist: [], // Disable DOM autocapture but keep error tracking
          },

          // Session recording enabled for error context and debugging
          disable_session_recording: false,
          session_recording: {
            // Privacy-first settings - mask sensitive inputs
            maskAllInputs: true,
            // Block elements with specific classes/selectors from recording
            blockClass: 'ph-no-capture',
            blockSelector: '[data-ph-no-capture]',
          },

          // Disable non-essential features for stability
          disable_surveys: true,
          disable_web_experiments: true,

          // Error tracking optimizations
          capture_heatmaps: false,
          rageclick: false, // We handle this manually in error tracking

          // Performance and stability
          persistence: 'localStorage',
          persistence_name: 'savari_ph',

          // Security settings
          cross_subdomain_cookie: false,
          secure_cookie: true,

          // Development debugging
          debug: process.env.NODE_ENV === 'development',
          verbose: false,

          // Success callback
          loaded: (ph) => {
            setIsInitialized(true);
            if (process.env.NODE_ENV === 'development') {
            }
          },

          // Handle any network errors gracefully
          on_request_error: () => {
            // Silently handle network errors
            if (process.env.NODE_ENV === 'development') {
            }
          },
        });
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
        }
      }
    } else {
      if (process.env.NODE_ENV === 'development') {
      }
    }
  }, []);

  // Always render children, regardless of PostHog status
  if (typeof window === 'undefined' || !env.NEXT_PUBLIC_POSTHOG_KEY) {
    return <>{children}</>;
  }

  return (
    <PHProvider client={posthog}>
      {children}
    </PHProvider>
  );
}
