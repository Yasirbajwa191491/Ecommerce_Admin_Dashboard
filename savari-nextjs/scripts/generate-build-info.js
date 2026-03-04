#!/usr/bin/env node

/**
 * Build script to generate build information for version tracking
 * This script runs during the build process to inject build metadata
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getBuildInfo() {
    const packageJson = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8')
    );

    const buildTime = new Date().toISOString();
    const version = packageJson.version || '0.1.0';
    const gitCommit = process.env.VERCEL_GIT_COMMIT_SHA ||
        process.env.GITHUB_SHA ||
        crypto.randomBytes(8).toString('hex');

    // Generate a consistent build hash
    const buildHash = Buffer.from(`${version}-${gitCommit}`)
        .toString('base64')
        .slice(0, 12);

    return {
        version,
        buildTime,
        gitCommit: gitCommit.slice(0, 8), // Short commit hash
        buildHash,
        environment: process.env.NODE_ENV || 'production',
    };
}

function generateEnvFile() {
    const buildInfo = getBuildInfo();

    console.log('🔧 Generating build information...');
    console.log(`   Version: ${buildInfo.version}`);
    console.log(`   Build Hash: ${buildInfo.buildHash}`);
    console.log(`   Git Commit: ${buildInfo.gitCommit}`);
    console.log(`   Build Time: ${buildInfo.buildTime}`);

    // Create .env.local with build info (for Next.js to pick up)
    const envContent = `
# Auto-generated build information
NEXT_PUBLIC_APP_VERSION=${buildInfo.version}
NEXT_PUBLIC_BUILD_HASH=${buildInfo.buildHash}
NEXT_PUBLIC_BUILD_TIME=${buildInfo.buildTime}
BUILD_TIME=${buildInfo.buildTime}
`;

    // Write to .env.local for local development
    const envLocalPath = path.join(process.cwd(), '.env.local');
    if (fs.existsSync(envLocalPath)) {
        let existingEnv = fs.readFileSync(envLocalPath, 'utf-8');

        // Remove existing build info
        existingEnv = existingEnv.replace(
            /# Auto-generated build information[\s\S]*?(?=\n(?:[A-Z_]+=|$))/g,
            ''
        );

        fs.writeFileSync(envLocalPath, existingEnv + envContent);
    } else {
        fs.writeFileSync(envLocalPath, envContent);
    }

    // Also create a JSON file for reference
    const buildInfoPath = path.join(process.cwd(), '.next', 'build-info.json');

    // Ensure .next directory exists
    const nextDir = path.dirname(buildInfoPath);
    if (!fs.existsSync(nextDir)) {
        fs.mkdirSync(nextDir, { recursive: true });
    }

    fs.writeFileSync(buildInfoPath, JSON.stringify(buildInfo, null, 2));

    console.log('✅ Build information generated successfully!');

    return buildInfo;
}

// Main execution
const isMainModule = import.meta.url === `file://${process.argv[1]}`;

if (isMainModule) {
    try {
        generateEnvFile();
    } catch (error) {
        console.error('❌ Failed to generate build info:', error);
        process.exit(1);
    }
}

export { generateEnvFile, getBuildInfo };
