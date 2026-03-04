/**
 * Build information utilities for version tracking and update notifications
 */

/**
 * Gets the current environment build information
 */
export function getBuildInfo() {
    return {
        version: process.env.npm_package_version || '0.1.0',
        buildTime: process.env.BUILD_TIME || new Date().toISOString(),
        gitCommit: process.env.VERCEL_GIT_COMMIT_SHA ||
            process.env.GITHUB_SHA ||
            'unknown',
        environment: process.env.NODE_ENV || 'development',
        vercelUrl: process.env.VERCEL_URL || null,
    }
}

/**
 * Generates a consistent build hash for version comparison
 */
export function generateBuildHash(buildInfo = getBuildInfo()): string {
    const { version, buildTime, gitCommit } = buildInfo

    // Use git commit if available, otherwise use build time
    const identifier = gitCommit !== 'unknown' ? gitCommit : buildTime

    return Buffer.from(`${version}-${identifier}`)
        .toString('base64')
        .slice(0, 12)
}

/**
 * Client-side build information (safe for browser)
 */
export function getClientBuildInfo() {
    return {
        version: process.env.NEXT_PUBLIC_APP_VERSION || '0.1.0',
        environment: process.env.NODE_ENV || 'development',
        buildHash: process.env.NEXT_PUBLIC_BUILD_HASH || 'unknown',
    }
}

/**
 * Check if running in development mode
 */
export function isDevelopment(): boolean {
    return process.env.NODE_ENV === 'development'
}

/**
 * Check if version checking should be enabled
 */
export function shouldEnableVersionCheck(): boolean {
    // Disable in development unless explicitly enabled
    if (isDevelopment()) {
        return process.env.ENABLE_VERSION_CHECK === 'true'
    }

    // Enable in production by default
    return process.env.DISABLE_VERSION_CHECK !== 'true'
} 