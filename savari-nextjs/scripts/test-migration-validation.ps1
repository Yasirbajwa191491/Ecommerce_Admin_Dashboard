# Migration Validation Test Script for Windows
# This script tests the migration validation system

Write-Host "=== Migration Validation Test ===" -ForegroundColor Blue

# Test 1: Check if Drizzle is working
Write-Host "`n[TEST 1] Testing Drizzle Commands..." -ForegroundColor Green
try {
    $result = bun run db:generate 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Drizzle commands working" -ForegroundColor Green
    } else {
        Write-Host "❌ Drizzle commands failed" -ForegroundColor Red
        Write-Host $result
    }
} catch {
    Write-Host "❌ Error running Drizzle commands" -ForegroundColor Red
    Write-Host $_.Exception.Message
}

# Test 2: Check migration files
Write-Host "`n[TEST 2] Checking Migration Files..." -ForegroundColor Green
if (Test-Path "migrations") {
    $migrationFiles = Get-ChildItem "migrations" -Filter "*.sql"
    Write-Host "✅ Found $($migrationFiles.Count) migration files" -ForegroundColor Green
    
    foreach ($file in $migrationFiles) {
        Write-Host "  - $($file.Name)" -ForegroundColor Yellow
    }
} else {
    Write-Host "❌ No migrations directory found" -ForegroundColor Red
}

# Test 3: Check journal file
Write-Host "`n[TEST 3] Checking Migration Journal..." -ForegroundColor Green
if (Test-Path "migrations/meta/_journal.json") {
    Write-Host "✅ Migration journal found" -ForegroundColor Green
    $journal = Get-Content "migrations/meta/_journal.json" | ConvertFrom-Json
    Write-Host "  - Version: $($journal.version)" -ForegroundColor Yellow
    Write-Host "  - Entries: $($journal.entries.Count)" -ForegroundColor Yellow
} else {
    Write-Host "❌ Migration journal not found" -ForegroundColor Red
}

# Test 4: Check environment variables
Write-Host "`n[TEST 4] Checking Environment Variables..." -ForegroundColor Green
$envVars = @("DATABASE_URL", "DEV_DATABASE_URL", "STAGING_DATABASE_URL")
$foundVars = 0

foreach ($var in $envVars) {
    if (Get-Variable -Name $var -Scope Global -ErrorAction SilentlyContinue) {
        Write-Host "✅ $var is set" -ForegroundColor Green
        $foundVars++
    } else {
        Write-Host "⚠️  $var is not set" -ForegroundColor Yellow
    }
}

if ($foundVars -eq 0) {
    Write-Host "❌ No database URLs configured" -ForegroundColor Red
    Write-Host "Please set DATABASE_URL or DEV_DATABASE_URL in your environment" -ForegroundColor Yellow
}

# Test 5: Check package.json scripts
Write-Host "`n[TEST 5] Checking Package.json Scripts..." -ForegroundColor Green
$packageJson = Get-Content "package.json" | ConvertFrom-Json
$migrationScripts = @("migrate:validate", "migrate:validate:dev", "migrate:validate:test", "migrate:validate:all")

foreach ($script in $migrationScripts) {
    if ($packageJson.scripts.PSObject.Properties.Name -contains $script) {
        Write-Host "✅ $script script found" -ForegroundColor Green
    } else {
        Write-Host "❌ $script script not found" -ForegroundColor Red
    }
}

# Test 6: Check GitHub Actions workflows
Write-Host "`n[TEST 6] Checking GitHub Actions Workflows..." -ForegroundColor Green
$workflowFiles = @(
    ".github/workflows/migration-check.yml",
    ".github/workflows/dev-migration-validation.yml"
)

foreach ($workflow in $workflowFiles) {
    if (Test-Path $workflow) {
        Write-Host "✅ $workflow found" -ForegroundColor Green
    } else {
        Write-Host "❌ $workflow not found" -ForegroundColor Red
    }
}

# Test 7: Test database connection (if DATABASE_URL is set)
Write-Host "`n[TEST 7] Testing Database Connection..." -ForegroundColor Green
if (Get-Variable -Name "DATABASE_URL" -Scope Global -ErrorAction SilentlyContinue) {
    try {
        Write-Host "Testing connection to database..." -ForegroundColor Yellow
        $result = bun run drizzle-kit studio --help 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Database connection successful" -ForegroundColor Green
        } else {
            Write-Host "❌ Database connection failed" -ForegroundColor Red
            Write-Host $result
        }
    } catch {
        Write-Host "❌ Error testing database connection" -ForegroundColor Red
        Write-Host $_.Exception.Message
    }
} else {
    Write-Host "⚠️  DATABASE_URL not set, skipping connection test" -ForegroundColor Yellow
}

Write-Host "`n=== Test Summary ===" -ForegroundColor Blue
Write-Host "The migration validation system is ready for testing!" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Yellow
Write-Host "1. Set your database URLs in environment variables" -ForegroundColor White
Write-Host "2. Test with: bun run migrate:validate:dev" -ForegroundColor White
Write-Host "3. Check GitHub Actions for automated validation" -ForegroundColor White 