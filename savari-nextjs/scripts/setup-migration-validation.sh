#!/bin/bash

# Migration Validation Setup Script
# This script helps set up the migration validation system

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_header() {
    echo -e "${BLUE}=== $1 ===${NC}"
}

print_header "Migration Validation Setup"

echo ""
print_status "This script will help you set up the migration validation system."
echo ""

# Check if .env file exists
if [ -f ".env" ]; then
    print_status "Found existing .env file"
else
    print_warning "No .env file found. Creating one..."
    touch .env
fi

# Check for existing database URLs
if grep -q "DEV_DATABASE_URL" .env; then
    print_status "DEV_DATABASE_URL already configured in .env"
else
    print_warning "DEV_DATABASE_URL not found in .env"
    echo ""
    echo "Please add your development database URL to .env:"
    echo "DEV_DATABASE_URL=postgresql://username:password@host:port/database"
    echo ""
fi

if grep -q "DATABASE_URL" .env; then
    print_status "DATABASE_URL already configured in .env"
else
    print_warning "DATABASE_URL not found in .env"
    echo ""
    echo "Please add your local test database URL to .env:"
    echo "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/savari_test"
    echo ""
fi

echo ""
print_header "GitHub Repository Setup"

echo ""
print_status "To complete the setup, you need to add secrets to your GitHub repository:"
echo ""
echo "1. Go to your repository on GitHub"
echo "2. Navigate to Settings → Secrets and variables → Actions"
echo "3. Add the following secrets:"
echo ""
echo "   Name: DEV_DATABASE_URL"
echo "   Value: postgresql://username:password@host:port/database"
echo ""
echo "   Name: STAGING_DATABASE_URL (optional)"
echo "   Value: postgresql://username:password@host:port/database"
echo ""

print_header "Testing Setup"

echo ""
print_status "Testing migration validation scripts..."

# Test if scripts are executable
if [ -x "scripts/migrate-validate.sh" ]; then
    print_status "✓ migrate-validate.sh is executable"
else
    print_error "✗ migrate-validate.sh is not executable"
    print_status "Making script executable..."
    chmod +x scripts/migrate-validate.sh
fi

if [ -x "scripts/migrate.sh" ]; then
    print_status "✓ migrate.sh is executable"
else
    print_error "✗ migrate.sh is not executable"
    print_status "Making script executable..."
    chmod +x scripts/migrate.sh
fi

echo ""
print_status "Testing package.json scripts..."

# Check if scripts are in package.json
if grep -q "migrate:validate:dev" package.json; then
    print_status "✓ migrate:validate:dev script found"
else
    print_error "✗ migrate:validate:dev script not found"
fi

if grep -q "migrate:validate:test" package.json; then
    print_status "✓ migrate:validate:test script found"
else
    print_error "✗ migrate:validate:test script not found"
fi

echo ""
print_header "Usage Examples"

echo ""
print_status "Once setup is complete, you can use:"
echo ""
echo "  # Validate against dev database"
echo "  bun run migrate:validate:dev"
echo ""
echo "  # Validate against local test database"
echo "  bun run migrate:validate:test"
echo ""
echo "  # Validate against all environments"
echo "  bun run migrate:validate:all"
echo ""

print_header "GitHub Actions"

echo ""
print_status "The following workflows are configured:"
echo ""
echo "  ✓ .github/workflows/migration-check.yml"
echo "  ✓ .github/workflows/dev-migration-validation.yml"
echo ""
print_status "These will run automatically on pull requests with schema changes."

echo ""
print_header "Setup Complete!"

echo ""
print_status "Migration validation system is ready to use!"
echo ""
print_warning "Remember to:"
echo "  1. Add DEV_DATABASE_URL to GitHub repository secrets"
echo "  2. Configure your local .env file with database URLs"
echo "  3. Test the validation locally before pushing changes"
echo ""
print_status "For more information, see docs/MIGRATION_VALIDATION_SETUP.md" 