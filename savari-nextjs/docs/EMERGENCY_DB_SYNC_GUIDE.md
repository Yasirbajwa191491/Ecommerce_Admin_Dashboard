# 🚨 Emergency Database Sync Guide

## 🚨 **CRITICAL ISSUE: Dev and Staging Databases Out of Sync**

Your `dev` and `staging` databases are **completely out of sync**, causing login failures and other critical issues.

### 🔍 **Issues Identified**

#### **Missing in Staging (Causing Login Problems):**
- ❌ `last_login_at timestamp with time zone`
- ❌ `last_login_ip text` 
- ❌ `last_login_user_agent text`

#### **Missing in Dev:**
- ❌ `quotes integer DEFAULT 0`
- ❌ `invoices integer DEFAULT 0`
- ❌ `bookings integer DEFAULT 0`

#### **Missing in Staging:**
- ❌ `wonderful_webhook_secret text`

## 🚀 **IMMEDIATE FIX**

### **Step 1: Apply Sync Migration**

```bash
# Option 1: Use the sync script (recommended)
DEV_DATABASE_URL="your_dev_db_url" STAGING_DATABASE_URL="your_staging_db_url" ./scripts/sync-environments.sh

# Option 2: Manual application
# For dev environment
DATABASE_URL="your_dev_db_url" bun run drizzle-kit migrate

# For staging environment  
DATABASE_URL="your_staging_db_url" bun run drizzle-kit migrate
```

### **Step 2: Verify Sync**

After applying the migration, both environments should have:

#### **User Table (Login Fix):**
```sql
-- These columns will be added to staging
last_login_at timestamp with time zone
last_login_ip text
last_login_user_agent text
```

#### **Businesses Table:**
```sql
-- These columns will be added to dev
quotes integer DEFAULT 0
invoices integer DEFAULT 0  
bookings integer DEFAULT 0
```

#### **Integration Settings Table:**
```sql
-- This column will be added to staging
wonderful_webhook_secret text
```

## 🔧 **Why This Happened**

1. **Different Migration Histories**: Each environment had different migration states
2. **Manual Database Changes**: Some changes were made directly to databases
3. **Environment-Specific Migrations**: Not all migrations were applied to all environments
4. **Missing Automatic Sync**: The Vercel migration system only runs on deployments

## 🛡️ **Prevention for Future**

### **1. Always Use Migrations**
```bash
# Never make direct database changes
# Always use: bun run db:generate
# Then apply to ALL environments
```

### **2. Test on Staging First**
```bash
# Apply to staging first
DATABASE_URL=$STAGING_DATABASE_URL bun run drizzle-kit migrate

# Test functionality
# Then apply to production
DATABASE_URL=$PRODUCTION_DATABASE_URL bun run drizzle-kit migrate
```

### **3. Use Environment Sync Script**
```bash
# After any schema changes, sync all environments
./scripts/sync-environments.sh
```

## 🧪 **Testing the Fix**

### **1. Test Login Functionality**
- Try logging in to both dev and staging
- Check if login tracking works
- Verify no more "out of sync" errors

### **2. Test Business Features**
- Check if business tracking columns work
- Verify quotes, invoices, bookings tracking

### **3. Test Webhook Features**
- Verify wonderful webhook secret functionality

## 📊 **Monitoring**

### **Check Migration Status**
```bash
# Check if migration was applied
DATABASE_URL="your_db_url" bun run drizzle-kit migrate --dry-run
```

### **Verify Schema Sync**
```bash
# Compare schemas after sync
# Use your schema diff tool to verify
```

## 🚨 **Emergency Rollback**

If the sync causes issues:

```bash
# Connect to database and manually remove columns if needed
psql $DATABASE_URL

# Example rollback commands:
-- ALTER TABLE "user" DROP COLUMN IF EXISTS "last_login_at";
-- ALTER TABLE "user" DROP COLUMN IF EXISTS "last_login_ip";
-- ALTER TABLE "user" DROP COLUMN IF EXISTS "last_login_user_agent";
```

## 📞 **Support**

### **If Sync Fails:**
1. Check database connectivity
2. Verify DATABASE_URL format
3. Check database permissions
4. Review migration logs

### **If Login Still Fails:**
1. Clear browser cache/cookies
2. Check application logs
3. Verify environment variables
4. Test with different user accounts

---

## ✅ **Expected Result**

After applying the sync migration:

- ✅ **Login functionality works** on both dev and staging
- ✅ **No more "out of sync" errors**
- ✅ **All business tracking features work**
- ✅ **Webhook functionality restored**
- ✅ **Both environments have identical schemas**

**This fix will resolve your critical login issues immediately!** 🚀 