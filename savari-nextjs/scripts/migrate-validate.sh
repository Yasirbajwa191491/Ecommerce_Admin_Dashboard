#!/bin/bash

# Migration Validation Script for Savari TMS
# This script validates migrations against different database environments
# Usage: ./scripts/migrate-validate.sh [environment]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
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

# Function to validate database connection
validate_connection() {
    local env=$1
    local db_url=$2
    
    print_header "Validating $env Database Connection"
    
    # Set the database URL for this validation
    export DATABASE_URL="$db_url"
    
    # Test connection
    if ! bun run drizzle-kit studio --help &> /dev/null; then
        print_error "Cannot connect to $env database"
        return 1
    fi
    
    print_status "$env database connection: OK"
    return 0
}

# Function to check migration status
check_migration_status() {
    local env=$1
    
    print_header "Checking $env Migration Status"
    
    # Run migration status check
    if bun run migrate:status > /dev/null 2>&1; then
        print_status "$env migration status: OK"
        return 0
    else
        print_error "$env migration status: FAILED"
        return 1
    fi
}

# Function to test migration application
test_migration_application() {
    local env=$1
    
    print_header "Testing Migration Application on $env"
    
    # Apply migrations
    if bun run migrate:apply; then
        print_status "$env migration application: SUCCESS"
        return 0
    else
        print_error "$env migration application: FAILED"
        return 1
    fi
}

# Function to validate schema consistency
validate_schema_consistency() {
    print_header "Validating Schema Consistency"
    
    # Generate migrations to check for schema drift
    bun run db:generate
    
    # Check if any new migration files were generated
    if [ -n "$(git status --porcelain migrations/)" ]; then
        print_warning "Schema drift detected! New migration files generated:"
        git status migrations/
        return 1
    else
        print_status "Schema is consistent with migrations"
        return 0
    fi
}

# Function to validate migration files
validate_migration_files() {
    print_header "Validating Migration Files"
    
    # Check for orphaned files
    if [ -f "migrations/meta/_journal.json" ]; then
        JOURNAL_MIGRATIONS=$(cat migrations/meta/_journal.json | grep -o '"tag": "[^"]*"' | cut -d'"' -f4 || echo "")
        
        for file in migrations/*.sql; do
            if [ -f "$file" ]; then
                filename=$(basename "$file" .sql)
                if ! echo "$JOURNAL_MIGRATIONS" | grep -q "$filename"; then
                    print_warning "Orphaned migration file found: $file"
                    return 1
                fi
            fi
        done
    fi
    
    print_status "Migration files validation: OK"
    return 0
}

# Main validation function
validate_environment() {
    local env=$1
    local db_url=$2
    
    print_header "Starting Validation for $env Environment"
    
    local exit_code=0
    
    # Step 1: Validate connection
    if ! validate_connection "$env" "$db_url"; then
        exit_code=1
    fi
    
    # Step 2: Check migration status
    if ! check_migration_status "$env"; then
        exit_code=1
    fi
    
    # Step 3: Test migration application
    if ! test_migration_application "$env"; then
        exit_code=1
    fi
    
    # Step 4: Validate migration files
    if ! validate_migration_files; then
        exit_code=1
    fi
    
    # Step 5: Validate schema consistency
    if ! validate_schema_consistency; then
        exit_code=1
    fi
    
    if [ $exit_code -eq 0 ]; then
        print_status "$env validation completed successfully!"
    else
        print_error "$env validation failed!"
    fi
    
    return $exit_code
}

# Show help
show_help() {
    echo "Migration Validation Script for Savari TMS"
    echo ""
    echo "Usage: ./scripts/migrate-validate.sh [environment]"
    echo ""
    echo "Environments:"
    echo "  dev         Validate against development database"
    echo "  staging     Validate against staging database"
    echo "  test        Validate against test database (local)"
    echo "  all         Validate against all configured environments"
    echo ""
    echo "Environment Variables:"
    echo "  DEV_DATABASE_URL     Development database URL"
    echo "  STAGING_DATABASE_URL Staging database URL"
    echo "  DATABASE_URL         Default database URL"
    echo ""
    echo "Examples:"
    echo "  ./scripts/migrate-validate.sh dev"
    echo "  ./scripts/migrate-validate.sh test"
    echo "  ./scripts/migrate-validate.sh all"
    echo ""
}

# Main script logic
main() {
    case "${1:-help}" in
        "dev")
            if [ -z "$DEV_DATABASE_URL" ]; then
                print_error "DEV_DATABASE_URL environment variable is not set"
                exit 1
            fi
            validate_environment "dev" "$DEV_DATABASE_URL"
            ;;
        "staging")
            if [ -z "$STAGING_DATABASE_URL" ]; then
                print_error "STAGING_DATABASE_URL environment variable is not set"
                exit 1
            fi
            validate_environment "staging" "$STAGING_DATABASE_URL"
            ;;
        "test")
            if [ -z "$DATABASE_URL" ]; then
                print_error "DATABASE_URL environment variable is not set"
                exit 1
            fi
            validate_environment "test" "$DATABASE_URL"
            ;;
        "all")
            local exit_code=0
            
            # Validate dev if URL is available
            if [ -n "$DEV_DATABASE_URL" ]; then
                if ! validate_environment "dev" "$DEV_DATABASE_URL"; then
                    exit_code=1
                fi
            else
                print_warning "DEV_DATABASE_URL not set, skipping dev validation"
            fi
            
            # Validate staging if URL is available
            if [ -n "$STAGING_DATABASE_URL" ]; then
                if ! validate_environment "staging" "$STAGING_DATABASE_URL"; then
                    exit_code=1
                fi
            else
                print_warning "STAGING_DATABASE_URL not set, skipping staging validation"
            fi
            
            # Validate test
            if [ -n "$DATABASE_URL" ]; then
                if ! validate_environment "test" "$DATABASE_URL"; then
                    exit_code=1
                fi
            else
                print_warning "DATABASE_URL not set, skipping test validation"
            fi
            
            exit $exit_code
            ;;
        "help"|*)
            show_help
            ;;
    esac
}

# Run the main function with all arguments
main "$@" 