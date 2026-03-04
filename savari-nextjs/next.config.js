/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
await import("./src/env.js");

/** @type {import("next").NextConfig} */
const config = {
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Add images configuration to allow utfs.io and Liveblocks domains
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'utfs.io',
      },
      {
        protocol: 'https',
        hostname: 'api.liveblocks.io',
      },
      {
        protocol: 'https',
        hostname: '*.liveblocks.io',
      },
      {
        protocol: 'https',
        hostname: 'liveblocks.net',
      },
      {
        protocol: 'https',
        hostname: '*.liveblocks.net',
      },
      {
        protocol: 'https',
        hostname: 'cdn.liveblocks.net',
      },
      {
        protocol: 'https',
        hostname: 'assets.liveblocks.net',
      },
      {
        protocol: 'https',
        hostname: 'static.liveblocks.net',
      },
      {
        protocol: 'https',
        hostname: 'cdn.jsdelivr.net',
      }
    ],
  },
  experimental: {
    serverActions: {
      // Allow large CSV/XLSX uploads for background import (50 MB)
      bodySizeLimit: 50 * 1024 * 1024, // 50MB
    },
  },
  webpack(config) {
    config.module.rules.push({
      test: /\.svg$/,
      use: ["@svgr/webpack"],
    });
    return config;
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://eu-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://eu.i.posthog.com/:path*",
      },
      {
        source: "/ingest/decide",
        destination: "https://eu.i.posthog.com/decide",
      },
    ];
  },
  // This is required to support PostHog trailing slash API requests
  skipTrailingSlashRedirect: true,
  async headers() {
    // Use updated CSP with jsdelivr support
    const isDev = process.env.NODE_ENV === 'development';

    if (isDev) {
      // Development CSP with all necessary domains
      const stripeSrc = "https://js.stripe.com";
      const intercomSrc = "https://app.intercom.io https://widget.intercom.io https://js.intercomcdn.com https://*.intercom.io https://*.intercomassets.com";
      const posthogSrc = "https://eu.i.posthog.com https://eu-assets.i.posthog.com";
      const utfsSrc = "https://utfs.io";
      const googleMapsSrc = "https://*maps.googleapis.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com";
      const mapboxSrc = "https://api.mapbox.com https://*.tiles.mapbox.com https://events.mapbox.com";
      const liveblocksSrc = "https://api.liveblocks.io wss://api.liveblocks.io https://*.liveblocks.io https://*.liveblocks.net https://liveblocks.net https://cdn.liveblocks.net https://assets.liveblocks.net https://static.liveblocks.net";
      const emojiSrc = "https://cdn.jsdelivr.net";

      const devCsp = [
        "default-src 'self'",
        `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: ${stripeSrc} ${intercomSrc} ${posthogSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
        `script-src-elem 'self' 'unsafe-inline' ${stripeSrc} ${intercomSrc} ${posthogSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
        `connect-src 'self' ${stripeSrc} ${intercomSrc} ${posthogSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
        `img-src 'self' data: blob: ${stripeSrc} ${intercomSrc} ${posthogSrc} ${utfsSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
        `font-src 'self' data: ${liveblocksSrc} ${emojiSrc}`,
        `style-src 'self' 'unsafe-inline' ${liveblocksSrc} ${emojiSrc}`,
        `worker-src 'self' blob:`,
        `child-src 'self' blob: ${liveblocksSrc}`,
        `frame-src 'self' ${liveblocksSrc}`,
        `media-src 'self' blob: data: ${liveblocksSrc} ${emojiSrc}`,
      ].join('; ');

      return [
        {
          source: "/(.*)",
          headers: [
            { key: "Content-Security-Policy", value: devCsp },
          ],
        },
      ];
    }

    // Production CSP
    const stripeSrc = "https://js.stripe.com";
    const intercomSrc = "https://app.intercom.io https://widget.intercom.io https://js.intercomcdn.com https://*.intercom.io https://*.intercomassets.com";
    const posthogSrc = "https://eu.i.posthog.com https://eu-assets.i.posthog.com";
    // Add utfs.io to the img-src CSP
    const utfsSrc = "https://utfs.io";
    // Add Google Maps domains for Places API
    const googleMapsSrc = "https://*maps.googleapis.com https://maps.googleapis.com https://maps.gstatic.com https://*.googleapis.com https://*.gstatic.com";
    // Add Mapbox domains for map functionality
    const mapboxSrc = "https://api.mapbox.com https://*.tiles.mapbox.com https://events.mapbox.com";
    // Add comprehensive Liveblocks domains for all functionality
    const liveblocksSrc = "https://api.liveblocks.io wss://api.liveblocks.io https://*.liveblocks.io https://*.liveblocks.net https://liveblocks.net https://cdn.liveblocks.net https://assets.liveblocks.net https://static.liveblocks.net";
    // Add jsdelivr CDN for emoji data
    const emojiSrc = "https://cdn.jsdelivr.net";
    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: ${stripeSrc} ${intercomSrc} ${posthogSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
      `script-src-elem 'self' 'unsafe-inline' ${stripeSrc} ${intercomSrc} ${posthogSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
      `connect-src 'self' ${stripeSrc} ${intercomSrc} ${posthogSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
      `img-src 'self' data: blob: ${stripeSrc} ${intercomSrc} ${posthogSrc} ${utfsSrc} ${googleMapsSrc} ${mapboxSrc} ${liveblocksSrc} ${emojiSrc}`,
      `font-src 'self' data: ${liveblocksSrc} ${emojiSrc}`,
      `style-src 'self' 'unsafe-inline' ${liveblocksSrc} ${emojiSrc}`,
      `worker-src 'self' blob:`,
      `child-src 'self' blob: ${liveblocksSrc}`,
      `frame-src 'self' ${liveblocksSrc}`,
      `media-src 'self' blob: data: ${liveblocksSrc} ${emojiSrc}`,
    ].join('; ');

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
};

export default config;
