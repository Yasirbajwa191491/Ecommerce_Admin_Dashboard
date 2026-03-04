# Migration Validation Setup Guide

This guide explains how to set up and use the migration validation system for the Savari TMS project.

## Overview

The migration validation system ensures that database migrations are safe to apply before merging to the dev branch. It includes:

- **Automated validation** against the dev database
- **Schema consistency checks**
- **Migration file validation**
- **GitHub Actions integration**

## Setup Instructions

### 1. GitHub Repository Secrets

Add the following secrets to your GitHub repository:

1. Go to your repository settings
2. Navigate to "Secrets and variables" → "Actions"
3. Add the following secrets:

```
DEV_DATABASE_URL=postgresql://username:password@host:port/database
```

**Example:**

```
DEV_DATABASE_URL=postgresql://savari_dev:password123@dev-db.savari.com:5432/savari_dev
```

### 2. Local Development Setup

For local validation, create a `.env` file with your database URLs:

```bash
# Development database
DEV_DATABASE_URL=postgresql://username:password@host:port/database

# Local test database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/savari_test

# Staging database (optional)
STAGING_DATABASE_URL=postgresql://username:password@host:port/database
```

## Usage

### Local Validation

```bash
# Validate against dev database
bun run migrate:validate:dev

# Validate against local test database
bun run migrate:validate:test

# Validate against all configured environments
bun run migrate:validate:all
```

### Manual Script Usage

```bash
# Validate dev database
./scripts/migrate-validate.sh dev

# Validate test database
./scripts/migrate-validate.sh test

# Validate all environments
./scripts/migrate-validate.sh all
```

### GitHub Actions

The validation runs automatically on pull requests that modify:

- `src/db/schema/**`
- `migrations/**`
- `drizzle.config.ts`

## Validation Process

The validation system performs the following checks:

### 1. Database Connection

- Tests connection to the target database
- Verifies credentials and network access

### 2. Migration Status

- Checks current migration status
- Identifies pending migrations

### 3. Migration Application

- Applies pending migrations
- Tests migration execution

### 4. Migration Files

- Validates migration file integrity
- Checks for orphaned migration files
- Ensures journal consistency

### 5. Schema Consistency

- Generates migrations to detect schema drift
- Ensures schema matches migration files

## Troubleshooting

### Common Issues

#### 1. Database Connection Failed

```
❌ Cannot connect to dev database
```

**Solution:**

- Verify `DEV_DATABASE_URL` is correct
- Check database server is running
- Ensure network access is available

#### 2. Schema Drift Detected

```
⚠️ Schema drift detected! New migration files generated
```

**Solution:**

- Run `bun run migrate:generate` to create missing migrations
- Commit the new migration files
- Push changes and re-run validation

#### 3. Orphaned Migration Files

```
⚠️ Orphaned migration file found: migrations/20241201_123456_example.sql
```

**Solution:**

- Remove orphaned migration files
- Regenerate migrations if needed
- Update migration journal

### Debug Commands

```bash
# Check migration status
bun run migrate:status

# Generate migrations
bun run db:generate

# Apply migrations
bun run migrate:apply

# Validate migration files
bun run migrate:validate
```

## Best Practices

### 1. Always Validate Before Merging

- Run validation locally before pushing
- Check GitHub Actions results
- Address any validation failures

### 2. Keep Migrations Small

- Create focused, incremental migrations
- Avoid large schema changes in single migration
- Test migrations thoroughly

### 3. Use Descriptive Migration Names

- Include feature/issue reference
- Describe the change clearly
- Follow naming conventions

### 4. Review Migration Content

- Always review generated migrations
- Ensure SQL is correct and safe
- Test on development database first

## Integration with CI/CD

The validation system integrates with your existing CI/CD pipeline:

1. **Pull Request Validation**: Automatically runs on PRs with schema changes
2. **Status Checks**: Updates PR status with validation results
3. **Comments**: Provides detailed feedback on validation results
4. **Blocking**: Can be configured to block merges on validation failure

## Configuration

### Environment Variables

| Variable               | Description              | Required |
| ---------------------- | ------------------------ | -------- |
| `DEV_DATABASE_URL`     | Development database URL | Yes      |
| `DATABASE_URL`         | Default database URL     | Yes      |
| `STAGING_DATABASE_URL` | Staging database URL     | No       |

### GitHub Actions Configuration

The validation workflows are configured in:

- `.github/workflows/migration-check.yml` - General migration validation
- `.github/workflows/dev-migration-validation.yml` - Dev-specific validation

## Support

For issues with the migration validation system:

1. Check the GitHub Actions logs for detailed error messages
2. Review the troubleshooting section above
3. Contact the development team for assistance

## Security Notes

- Database URLs contain sensitive credentials
- Always use GitHub secrets for database URLs
- Never commit database credentials to version control
- Rotate database passwords regularly
