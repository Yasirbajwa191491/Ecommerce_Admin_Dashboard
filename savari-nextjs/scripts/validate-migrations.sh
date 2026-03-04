#!/bin/bash

# Enhanced Migration Validation Script
# Detects migration conflicts, snapshot issues, and journal inconsistencies

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_status() { echo -e "${GREEN}[✓]${NC} $1"; }
print_warning() { echo -e "${YELLOW}[⚠]${NC} $1"; }
print_error() { echo -e "${RED}[✗]${NC} $1"; }
print_header() { echo -e "${BLUE}=== $1 ===${NC}"; }

ERRORS_FOUND=0

# Check if required files exist
check_basic_structure() {
    print_header "Checking Migration Structure"
    
    if [ ! -d "migrations" ]; then
        print_error "No migrations directory found"
        return 0  # This is OK for new projects
    fi
    
    if [ ! -f "migrations/meta/_journal.json" ]; then
        print_error "No migration journal found at migrations/meta/_journal.json"
        ERRORS_FOUND=$((ERRORS_FOUND + 1))
        return 1
    fi
    
    print_status "Basic structure is valid"
    return 0
}

# Check for orphaned migration files
check_orphaned_files() {
    print_header "Checking for Orphaned Migration Files"
    
    if [ ! -f "migrations/meta/_journal.json" ]; then
        return 0
    fi
    
        # Get migrations from journal
    JOURNAL_MIGRATIONS=$(cat migrations/meta/_journal.json | ./jq.exe -r '.entries[].tag' 2>/dev/null || cat migrations/meta/_journal.json | jq -r '.entries[].tag' 2>/dev/null || echo "")

         # Check each SQL file
     ORPHANED_COUNT=0
     for file in migrations/*.sql; do
        if [ -f "$file" ]; then
            filename=$(basename "$file" .sql)
            if ! echo "$JOURNAL_MIGRATIONS" | grep -q "^$filename$"; then
                print_error "Orphaned migration file: $file (not in journal)"
                ORPHANED_COUNT=$((ORPHANED_COUNT + 1))
                ERRORS_FOUND=$((ERRORS_FOUND + 1))
            fi
        fi
    done
    
    if [ $ORPHANED_COUNT -eq 0 ]; then
        print_status "No orphaned migration files found"
    else
        print_error "Found $ORPHANED_COUNT orphaned migration files"
    fi
}

# Check for missing migration files
check_missing_files() {
    print_header "Checking for Missing Migration Files"
    
    if [ ! -f "migrations/meta/_journal.json" ]; then
        return 0
    fi
    
        # Get migrations from journal
    JOURNAL_MIGRATIONS=$(cat migrations/meta/_journal.json | ./jq.exe -r '.entries[].tag' 2>/dev/null || cat migrations/meta/_journal.json | jq -r '.entries[].tag' 2>/dev/null || echo "")

    MISSING_COUNT=0
    while read -r migration; do
        if [ -n "$migration" ] && [ ! -f "migrations/${migration}.sql" ]; then
            print_error "Missing migration file: migrations/${migration}.sql (referenced in journal)"
            MISSING_COUNT=$((MISSING_COUNT + 1))
            ERRORS_FOUND=$((ERRORS_FOUND + 1))
        fi
    done < <(echo "$JOURNAL_MIGRATIONS")
    
    if [ $MISSING_COUNT -eq 0 ]; then
        print_status "All journal migrations have corresponding files"
    fi
}

# Check for snapshot conflicts (the main issue we had)
check_snapshot_conflicts() {
    print_header "Checking for Snapshot Conflicts"
    
    if [ ! -d "migrations/meta" ]; then
        return 0
    fi
    
    # Check for multiple snapshots with same parent reference
    CONFLICT_COUNT=0
    
         # Find all snapshot files
     for snapshot in migrations/meta/*_snapshot.json; do
        if [ -f "$snapshot" ]; then
            # Check if this snapshot references a parent that others also reference
            PARENT=$(cat "$snapshot" | jq -r '.prevId // empty' 2>/dev/null || echo "")
            if [ -n "$PARENT" ]; then
                # Count how many snapshots reference this parent
                                 PARENT_REFS=$(grep -l "\"prevId\": \"$PARENT\"" migrations/meta/*_snapshot.json 2>/dev/null | wc -l || echo "0")
                if [ $PARENT_REFS -gt 1 ]; then
                    print_error "Snapshot conflict: Multiple snapshots reference parent $PARENT"
                    grep -l "\"prevId\": \"$PARENT\"" migrations/meta/*_snapshot.json 2>/dev/null | while read -r file; do
                        print_error "  - $(basename "$file")"
                    done
                    CONFLICT_COUNT=$((CONFLICT_COUNT + 1))
                    ERRORS_FOUND=$((ERRORS_FOUND + 1))
                fi
            fi
        fi
    done
    
    if [ $CONFLICT_COUNT -eq 0 ]; then
        print_status "No snapshot conflicts detected"
    else
        print_error "Found $CONFLICT_COUNT snapshot conflicts"
    fi
}

# Check for duplicate migration timestamps
check_duplicate_timestamps() {
    print_header "Checking for Duplicate Timestamps"
    
    DUPLICATE_COUNT=0
    
         # Extract timestamps from migration files
     for file in migrations/*.sql; do
        if [ -f "$file" ]; then
            filename=$(basename "$file" .sql)
            timestamp=$(echo "$filename" | grep -o '^[0-9]\{14\}' || echo "")
            if [ -n "$timestamp" ]; then
                # Count files with same timestamp
                                 SAME_TIMESTAMP=$(ls migrations/${timestamp}_*.sql 2>/dev/null | wc -l || echo "0")
                if [ $SAME_TIMESTAMP -gt 1 ]; then
                    print_error "Duplicate timestamp $timestamp found in:"
                    ls migrations/${timestamp}_*.sql 2>/dev/null | while read -r duplicate_file; do
                        print_error "  - $(basename "$duplicate_file")"
                    done
                    DUPLICATE_COUNT=$((DUPLICATE_COUNT + 1))
                    ERRORS_FOUND=$((ERRORS_FOUND + 1))
                fi
            fi
        fi
    done
    
    if [ $DUPLICATE_COUNT -eq 0 ]; then
        print_status "No duplicate timestamps found"
    fi
}

# Test drizzle-kit check (migration-specific validation only)
test_drizzle_check() {
    print_header "Running Drizzle Kit Validation"
    
    if ! command -v bun &> /dev/null; then
        print_warning "Bun not found, skipping drizzle-kit check"
        return 0
    fi
    
    # Only check drizzle-kit validation, capture output for debugging
    if bun run drizzle-kit check >/dev/null 2>&1; then
        print_status "Drizzle kit validation passed"
    else
        print_error "Drizzle kit validation failed"
        echo "Running drizzle-kit check for detailed output:"
        bun run drizzle-kit check || true
        ERRORS_FOUND=$((ERRORS_FOUND + 1))
    fi
}

# Check for common migration patterns that cause conflicts
check_migration_patterns() {
    print_header "Checking Migration Patterns"
    
    # Check for migrations that might conflict
    PATTERN_ISSUES=0
    
    # Look for migrations created very close in time (likely conflicts)
    TIMESTAMPS=()
         for file in migrations/*.sql; do
        if [ -f "$file" ]; then
            filename=$(basename "$file" .sql)
            timestamp=$(echo "$filename" | grep -o '^[0-9]\{14\}' || echo "")
            if [ -n "$timestamp" ]; then
                TIMESTAMPS+=("$timestamp")
            fi
        fi
    done
    
    # Sort timestamps and check for close proximity (within 1 minute)
    if [ ${#TIMESTAMPS[@]} -gt 1 ]; then
        SORTED_TIMESTAMPS=($(printf '%s\n' "${TIMESTAMPS[@]}" | sort))
        
        for i in $(seq 1 $((${#SORTED_TIMESTAMPS[@]} - 1))); do
            CURRENT=${SORTED_TIMESTAMPS[$i]}
            PREVIOUS=${SORTED_TIMESTAMPS[$((i-1))]}
            
            # Convert to comparable format and check difference
            CURRENT_MIN=${CURRENT:0:12}  # YYYYMMDDHHMM
            PREVIOUS_MIN=${PREVIOUS:0:12}
            
            if [ "$CURRENT_MIN" = "$PREVIOUS_MIN" ]; then
                print_warning "Migrations created within same minute may conflict:"
                print_warning "  - $PREVIOUS"
                print_warning "  - $CURRENT"
                PATTERN_ISSUES=$((PATTERN_ISSUES + 1))
            fi
        done
    fi
    
    if [ $PATTERN_ISSUES -eq 0 ]; then
        print_status "No problematic migration patterns detected"
    fi
}

# Main validation function
main() {
    print_header "Enhanced Migration Validation"
    echo "Checking for migration conflicts and issues..."
    echo ""
    
    check_basic_structure
    check_orphaned_files  
    check_missing_files
    check_snapshot_conflicts
    check_duplicate_timestamps
    check_migration_patterns
    test_drizzle_check
    
    echo ""
    
    if [ $ERRORS_FOUND -eq 0 ]; then
        print_status "All migration validation checks passed! ✨"
        exit 0
    else
        print_error "Found $ERRORS_FOUND validation errors that need to be fixed"
        echo ""
        print_header "🔧 How to Fix Migration Conflicts"
        echo "1. Back up your migrations: cp -r migrations migrations_backup"
        echo "2. Check the issues above and fix them manually, OR"
        echo "3. For severe conflicts, run the cleanup script:"
        echo "   - Remove conflicted files: rm migrations/*.sql migrations/meta/*"
        echo "   - Regenerate baseline: bun run db:generate"
        echo "4. Verify fix: bun run migrate:validate-enhanced"
        echo ""
        exit 1
    fi
}

# Check if jq is available
if ! command -v jq &> /dev/null; then
    print_warning "jq is not installed. Some checks will be limited."
    print_warning "Install jq for full validation: brew install jq (macOS) or apt-get install jq (Ubuntu)"
fi

main "$@" 