import { readFile } from 'fs/promises';
import { NextResponse } from 'next/server';
import { join } from 'path';

// Generate a build hash based on package.json version + build time
function generateBuildHash(): string {
    const buildTime = process.env.VERCEL_GIT_COMMIT_SHA ||
        process.env.BUILD_TIME ||
        Date.now().toString();
    const version = process.env.npm_package_version || '0.1.0';

    // Create a simple hash from version + build identifier
    return Buffer.from(`${version}-${buildTime}`).toString('base64').slice(0, 12);
}

// Cache the build hash so it's consistent during the app lifecycle
let cachedBuildHash: string | null = null;

async function getBuildHash(): Promise<string> {
    if (cachedBuildHash) {
        return cachedBuildHash;
    }

    try {
        // Try to read from a build-time generated file first
        const buildInfoPath = join(process.cwd(), '.next', 'BUILD_ID');
        const buildId = await readFile(buildInfoPath, 'utf-8').catch(() => null);

        if (buildId) {
            cachedBuildHash = buildId.trim().slice(0, 12);
        } else {
            cachedBuildHash = generateBuildHash();
        }
    } catch {
        cachedBuildHash = generateBuildHash();
    }

    return cachedBuildHash;
}

export async function GET() {
    try {
        const buildHash = await getBuildHash();

        return NextResponse.json({
            version: process.env.npm_package_version || '0.1.0',
            buildHash,
            timestamp: new Date().toISOString(),
            environment: process.env.NODE_ENV || 'development',
        }, {
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0',
            },
        });
    } catch (error) {

        return NextResponse.json({
            version: 'unknown',
            buildHash: 'unknown',
            timestamp: new Date().toISOString(),
            environment: process.env.NODE_ENV || 'development',
        }, {
            status: 500,
            headers: {
                'Cache-Control': 'no-cache, no-store, must-revalidate',
            },
        });
    }
} 