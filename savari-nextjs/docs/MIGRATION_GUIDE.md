# Migration Management Guide

This guide explains how to properly manage database migrations in the Savari TMS project.

## Overview

We use **Drizzle ORM** with a **timestamp-based migration system** to ensure database schema consistency across all environments. All migrations are tracked in a journal file and must be applied in order.

## Quick Start

### For Developers

```bash
# Generate a new migration after schema changes
bun run migrate:generate

# Apply migrations to your local database
bun run migrate:apply

# Check migration status
bun run migrate:status

# Validate migration files
bun run migrate:validate
```

### For CI/CD

```bash
# Run the complete CI/CD migration workflow
bun run migrate:ci
```

## Migration Workflow

### 1. Making Schema Changes

1. **Modify schema files** in `src/db/schema/`
2. **Generate migration**: `bun run migrate:generate`
3. **Review the generated migration** file
4. **Test locally**: `bun run migrate:apply`
5. **Commit both schema and migration files**

### 2. Migration File Naming

Migrations use timestamp-based naming:

```
YYYYMMDDHHMMSS_description.sql
```

Example: `20250624135306_add_nominal_codes.sql`

This ensures:

- ✅ Chronological ordering
- ✅ No conflicts between developers
- ✅ Clear migration history

### 3. Migration States

| State           | Description                       | Action Required        |
| --------------- | --------------------------------- | ---------------------- |
| 🟢 **Synced**   | Schema matches migrations         | None                   |
| 🟡 **Pending**  | New migration needs to be applied | Run `migrate:apply`    |
| 🔴 **Orphaned** | Migration files not in journal    | Run `migrate:validate` |
| ⚠️ **Drift**    | Schema changes without migration  | Run `migrate:generate` |

## Commands Reference

### Core Commands

```bash
# Show help
bun run migrate

# Generate new migration from schema changes
bun run migrate:generate

# Apply pending migrations to database
bun run migrate:apply

# Show current migration status
bun run migrate:status

# Validate migration files for issues
bun run migrate:validate

# Run CI/CD workflow (validate + apply)
bun run migrate:ci
```

### Development Only

```bash
# ⚠️ DANGER: Reset all migrations (dev only)
./scripts/migrate.sh reset
```

## Environment Setup

### Local Development

1. **Set up your database connection**:

   ```bash
   # In your .env file
   DATABASE_URL="postgresql://user:password@localhost:5432/savari_dev"
   ```

2. **Apply existing migrations**:

   ```bash
   bun run migrate:apply
   ```

3. **Start developing**:
   ```bash
   bun run dev
   ```

### Production/Vercel

Migrations are **automatically applied** during deployment via our Vercel build script.

Required environment variables:

- `DATABASE_URL` - Your production database connection string

## Best Practices

### ✅ Do's

- **Always generate migrations** after schema changes
- **Review migration content** before applying
- **Test migrations locally** before pushing
- **Commit schema and migration files together**
- **Use descriptive migration names**
- **Run `migrate:validate` before pushing**

### ❌ Don'ts

- **Never edit existing migration files** (create new ones instead)
- **Never delete migration files** that have been applied
- **Never push schema changes without migrations**
- **Never manually edit the migration journal**
- **Never use `db:push` in production**

## Troubleshooting

### Problem: Schema changes without migration

```bash
❌ Schema changes detected without corresponding migration!
```

**Solution**:

```bash
bun run migrate:generate
git add migrations/
git commit -m "feat: add migration for schema changes"
```

### Problem: Orphaned migration files

```bash
⚠️ Orphaned migration file found: migrations/old_migration.sql
```

**Solution**:

```bash
# Remove the orphaned file
rm migrations/old_migration.sql
rm migrations/meta/old_migration_snapshot.json

# Or regenerate if needed
bun run migrate:generate
```

### Problem: Migration conflicts

```bash
❌ Migration conflict detected
```

**Solution**:

1. Pull latest changes from main/dev branch
2. Regenerate your migration:
   ```bash
   rm your_migration.sql
   bun run migrate:generate
   ```
3. Resolve any conflicts and test

### Problem: Database out of sync

```bash
❌ Database schema doesn't match migrations
```

**Solution**:

```bash
# Apply pending migrations
bun run migrate:apply

# Or for development, reset and regenerate
./scripts/migrate.sh reset  # ⚠️ Dev only!
```

## Migration File Structure

```
migrations/
├── 20250624130359_initial_schema.sql      # Migration SQL
├── 20250624135306_add_nominal_codes.sql   # Another migration
└── meta/
    ├── _journal.json                       # Migration tracking
    ├── 20250624130359_snapshot.json        # Schema snapshots
    └── 20250624135306_snapshot.json
```

### Journal File (`_journal.json`)

Tracks applied migrations:

```json
{
  "version": "7",
  "dialect": "postgresql",
  "entries": [
    {
      "idx": 0,
      "version": "7",
      "when": 1750770239249,
      "tag": "20250624130359_initial_schema",
      "breakpoints": true
    }
  ]
}
```

## CI/CD Integration

### GitHub Actions

Automatic validation on pull requests:

- ✅ Validates migration files
- ✅ Checks for schema drift
- ✅ Tests migrations on clean database
- ✅ Comments on PR with results

### Vercel Deployment

Automatic migration application:

- ✅ Validates migrations before deployment
- ✅ Applies pending migrations
- ✅ Continues with normal build
- ✅ Rollback on migration failure

## Migration Safety

### Production Safety Features

- **Confirmation prompts** for production environments
- **Automatic validation** before applying
- **Rollback capabilities** on failure
- **Environment detection** (dev/staging/prod)
- **Backup recommendations** before major changes

### Schema Change Guidelines

1. **Additive changes** (new tables, columns) are generally safe
2. **Destructive changes** (dropping columns, tables) require careful planning
3. **Data migrations** should be tested thoroughly
4. **Index changes** may cause temporary performance impact

## Support

If you encounter issues:

1. **Check this guide** for common solutions
2. **Run migration validation**: `bun run migrate:validate`
3. **Check migration status**: `bun run migrate:status`
4. **Ask the team** in the development channel

## Migration Script Features

Our migration script (`scripts/migrate.sh`) provides:

- 🎨 **Colored output** for better readability
- 🔒 **Production safety** with confirmation prompts
- 📋 **Comprehensive validation** of migration files
- 🧪 **CI/CD integration** for automated workflows
- 🛡️ **Error handling** with helpful messages
- 📊 **Status reporting** for current state

---

**Remember**: Good migration hygiene prevents deployment issues and keeps the team productive! 🚀
