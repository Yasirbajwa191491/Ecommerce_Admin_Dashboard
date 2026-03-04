# 🛡️ Branch Protection Setup Guide

**Prevent migration conflicts with automated GitHub branch protection**

## Required Branch Protection Rules

### For `dev` Branch

Go to: **Settings** → **Branches** → **Add rule** → Branch name pattern: `dev`

#### ✅ Required Settings

**Protect matching branches:**
- ✅ Require a pull request before merging
- ✅ Require approvals: **1** (minimum)
- ✅ Dismiss stale reviews when new commits are pushed
- ✅ Require review from code owners (if you have CODEOWNERS)

**Require status checks to pass:**
- ✅ Require branches to be up to date before merging
- ✅ **Required status checks:**
  - `migration-check / Check Migration Conflicts` 
  - Any other CI checks you have

**Restrict pushes:**
- ✅ Restrict pushes that create files that match patterns: `migrations/*.sql`
- ✅ Only allow merge commits (prevents direct pushes)

#### 🎯 Why These Rules Matter

1. **PR Review Required** - Catch conflicts before merge
2. **Up-to-date branches** - Prevents stale migration conflicts  
3. **Migration check** - Our automated conflict detection
4. **Restrict migration pushes** - Forces migrations through PR process

### For `main` Branch (Production)

Same as dev branch, plus:
- ✅ **Require approvals: 2** (higher approval threshold)
- ✅ **Include administrators** (even admins follow rules)
- ✅ **Required status checks:**
  - `migration-check / Check Migration Conflicts`
  - `build` (if you have CI/CD)
  - `test` (if you have tests)

## 📋 CODEOWNERS Setup (Optional but Recommended)

Create `.github/CODEOWNERS` file:

```
# Global owners
* @your-team-lead

# Database migrations require extra review
migrations/ @database-admin @tech-lead
src/db/schema/ @database-admin @tech-lead
drizzle.config.ts @database-admin @tech-lead

# Critical config files
package.json @tech-lead
.env.example @tech-lead
```

## 🚨 Emergency Override Process

**If urgent fixes are needed:**

1. **Create hotfix branch** from main
2. **Apply minimal fix** (no schema changes if possible)
3. **Fast-track review** with team lead approval
4. **Merge to main** first, then to dev

**For migration emergencies:**
1. **Coordinate with team** - don't work solo
2. **Use the cleanup process** from Migration Guide
3. **Test thoroughly** before merge
4. **Document the fix** in PR description

## 🔧 How to Configure

### Step 1: Enable Branch Protection
```bash
# Repository Settings → Branches → Add rule
# Branch name pattern: dev
# Configure settings as above
```

### Step 2: Verify GitHub Actions
Our workflow `.github/workflows/pr-migration-check.yml` will automatically:
- ✅ Check for migration conflicts
- ✅ Validate schema consistency  
- ✅ Test migration application
- ✅ Comment on PRs with issues

### Step 3: Test the Setup
1. Create a test branch with migration changes
2. Open PR to dev
3. Verify the migration check runs
4. Confirm PR is blocked if conflicts exist

## 📊 Monitoring and Alerts

**Set up notifications for:**
- Failed migration checks
- Direct pushes to protected branches (shouldn't happen)
- Emergency overrides being used

**Weekly review:**
- Check migration conflict frequency
- Review emergency overrides
- Update protection rules if needed

## 🎯 Benefits

Once configured, you'll get:
- ✅ **Zero migration conflicts** reaching dev/main
- ✅ **Automatic conflict detection** in PRs
- ✅ **Team coordination** enforced through reviews  
- ✅ **Clear fix instructions** when issues occur
- ✅ **Audit trail** of all migration changes

## 🔍 Troubleshooting

**"Migration check not running"**
- Check workflow file exists: `.github/workflows/pr-migration-check.yml`
- Verify branch protection includes the required check
- Check GitHub Actions permissions

**"False positive conflicts"** 
- Update validation script: `scripts/validate-migrations.sh`
- Test locally: `bun run migrate:validate-enhanced`
- Open issue if script needs improvement

**"Team bypassing protections"**
- Enable "Include administrators" 
- Review and educate team on process
- Consider stricter approval requirements 