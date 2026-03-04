# Database Schema Management

This guide explains how to maintain consistent database structures across dev, staging, and production environments.

## 🎯 Simple Goal: All Tables Exist Everywhere

All environments should have **all required tables** without losing any data.

## 🔧 Simple Tool

### Ensure All Tables Exist
```bash
# Make sure all tables from schema exist in database
bun run tables:ensure
```

**What it does:**
- Uses `drizzle-kit push --force` to sync schema safely
- Creates missing tables without touching existing data
- Safe to run multiple times
- Works in all environments (dev/staging/prod)

## 🏗️ Migration Strategies

### 1. **Standard Approach** (Recommended)
Use migrations for controlled, versioned changes:

```bash
# 1. Make schema changes in code
# 2. Generate migration
bun run db:generate

# 3. Apply to dev
bun run db:migrate

# 4. Test thoroughly
# 5. Deploy to staging/prod via CI/CD
```

### 2. **Emergency Sync** (When migrations are broken)
Use table ensure for immediate fix:

```bash
# Ensure all tables exist everywhere
bun run tables:ensure
```

### 3. **Baseline Reset** (When starting fresh)
```bash
# 1. Backup data if needed
# 2. Drop all migrations
rm migrations/*.sql
rm migrations/meta/*.json

# 3. Generate new baseline
bun run db:generate

# 4. Ensure all tables exist
bun run tables:ensure
```

## 📋 Environment Setup

### Required Environment Variables

**Development:**
```env
DATABASE_URL=postgresql://...
```

**Staging/Production:**
```env
DATABASE_URL=postgresql://...
STAGING_DATABASE_URL=postgresql://... (optional)
PROD_DATABASE_URL=postgresql://... (optional)
```

### CI/CD Integration

Add to your deployment pipeline:

```yaml
# .github/workflows/deploy.yml
- name: Ensure All Tables Exist
  run: bun run tables:ensure
```

## 🚨 Common Issues & Solutions

### Issue: "Table already exists" during migration
**Cause:** Migration tracking out of sync with actual schema

**Solution:**
```bash
# Ensure all tables exist
bun run tables:ensure
```

### Issue: Missing tables in staging/prod
**Cause:** Deployment didn't apply all migrations

**Solution:**
```bash
# Ensure all tables exist
bun run tables:ensure
```

### Issue: Different column types across environments
**Cause:** Manual database changes or incomplete migrations

**Solution:**
```bash
# Ensure all tables exist
bun run tables:ensure

# Then regenerate clean migrations if needed
bun run db:generate
```

## ✅ Best Practices

### 1. **Always Ensure Tables Before Deploy**
```bash
# Add to pre-deployment checklist
bun run tables:ensure
```

### 2. **Use Migration Fallback**
Your deployment should handle migration failures gracefully:
```bash
# migrate.sh already includes this pattern
if bun run drizzle-kit migrate; then
    echo "✅ Migrations applied"
else
    echo "⚠️ Migration failed, using schema sync..."
    bun run drizzle-kit push --force
fi
```

### 3. **Regular Table Checks**
```bash
# Weekly/monthly table checks
bun run tables:ensure

# Safe to run anytime
```

### 4. **Environment Isolation**
- **Never** run dev migrations against production
- **Always** test migrations in staging first
- **Use** separate database URLs for each environment

## 🔍 Troubleshooting Commands

```bash
# Ensure all tables exist
bun run tables:ensure

# See what drizzle would change
bun run drizzle-kit check

# Generate new migration from current schema
bun run db:generate

# View database in browser
bun run db:studio
```

## 📊 Simple Monitoring

Just ensure tables exist:

```bash
# Run this anytime to fix missing tables
bun run tables:ensure
```

If issues arise:
1. Run `bun run tables:ensure`
2. Check recent deployments
3. Review migration history if needed

## 🚀 Automation

### Deployment Integration
```bash
# In vercel-build.sh
echo "🔧 Ensuring all tables exist..."
bun run tables:ensure
```

This ensures all required tables exist across all environments! 🎯 