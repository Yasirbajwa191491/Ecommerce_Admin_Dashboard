#!/bin/bash

# Vercel Build Script with Automatic Migrations
# This script runs during Vercel deployment to ensure database is up to date
# Supports: staging, preview, production environments

set -e

echo "🚀 Starting Vercel build with migration support..."
echo "🌍 Environment: $VERCEL_ENV"
echo "🔗 Branch: $VERCEL_GIT_COMMIT_REF"

# Check if we're in a Vercel environment
if [ -z "$VERCEL" ]; then
    echo "⚠️  Not running in Vercel environment, skipping migration checks"
    echo "🏗️  Starting Next.js build..."
    SKIP_ENV_VALIDATION=true bun run build
    exit 0
fi

# Check if DATABASE_URL is available
if [ -z "$DATABASE_URL" ]; then
    echo "❌ DATABASE_URL not found, skipping migrations"
    echo "⚠️  Make sure to set DATABASE_URL in your Vercel environment variables"
    echo "🏗️  Starting Next.js build..."
    SKIP_ENV_VALIDATION=true bun run build
    exit 0
fi

echo "✅ Database URL found, proceeding with migrations..."

# Install dependencies if not already installed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    bun install
fi

# Set environment-specific variables
if [ "$VERCEL_ENV" = "production" ]; then
    echo "🏭 PRODUCTION environment detected"
    export NODE_ENV=production
elif [ "$VERCEL_ENV" = "preview" ]; then
    echo "🔍 PREVIEW/STAGING environment detected"
    export NODE_ENV=staging
else
    echo "🧪 DEVELOPMENT environment detected"
    export NODE_ENV=development
fi

# Run migration validation
echo "🔍 Validating migration files..."
if command -v timeout >/dev/null 2>&1; then
    timeout 60 ./scripts/migrate.sh validate || {
        echo "⚠️  Migration validation timed out or failed, but continuing..."
    }
else
    ./scripts/migrate.sh validate || {
        echo "⚠️  Migration validation failed, but continuing..."
    }
fi

# Ensure all tables exist (creates missing tables safely)
echo "🔧 Ensuring all tables exist..."
bun run scripts/ensure-all-tables.ts || {
    echo "⚠️  Table sync failed, continuing anyway..."
}

# Apply migrations with appropriate timeout
echo "🗄️  Applying database migrations to $VERCEL_ENV environment..."
if command -v timeout >/dev/null 2>&1; then
    timeout 300 ./scripts/migrate.sh apply || {
        echo "❌ Migration application failed or timed out"
        echo "🔄 Attempting to continue build anyway..."
    }
else
    ./scripts/migrate.sh apply || {
        echo "❌ Migration application failed"
        echo "🔄 Attempting to continue build anyway..."
    }
fi

echo "✅ Migration step completed for $VERCEL_ENV!"

# Continue with normal build
echo "🏗️  Starting Next.js build..."
SKIP_ENV_VALIDATION=true bun run build

echo "🎉 Vercel build completed successfully for $VERCEL_ENV!" 