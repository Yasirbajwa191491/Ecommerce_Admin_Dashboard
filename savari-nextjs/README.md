# Savari TMS

A comprehensive Transport Management System built with Next.js, Drizzle ORM, and modern web technologies.

## Quick Start

```bash
# Install dependencies
bun install

# Set up environment variables
cp .env.example .env

# Apply database migrations
bun run migrate:apply

# Start development server
bun run dev
```

## ✨ New Features

### 🔄 Update Notifications

The app now includes automatic update notifications that alert users when a new version is deployed:

- **Automatic Detection**: Polls for updates every 5 minutes in production
- **Smart Notifications**: Beautiful, non-intrusive notification with refresh button
- **Version Tracking**: Uses build hashes to detect new deployments
- **User Choice**: Users can refresh immediately or dismiss to update later
- **Analytics Integration**: Tracks update events in PostHog for monitoring

**How it works:**
1. App generates unique build hash during deployment
2. Client periodically checks `/api/version` endpoint
3. If build hash changes, shows update notification
4. User clicks "Refresh Now" to get latest version

**Configuration:**
- Enabled by default in production
- Disabled in development (set `ENABLE_VERSION_CHECK=true` to test)
- Can be disabled with `DISABLE_VERSION_CHECK=true`

## Migration Management 🗄️

We use a **timestamp-based migration system** to ensure database consistency across all environments.

### Quick Commands

```bash
# After making schema changes
bun run migrate:generate    # Generate new migration
bun run migrate:apply       # Apply to database
bun run migrate:status      # Check current state
bun run migrate:validate    # Validate files
```

### Developer Workflow

1. **Modify schema** in `src/db/schema/`
2. **Generate migration**: `bun run migrate:generate`
3. **Review & test**: Check the generated SQL
4. **Apply locally**: `bun run migrate:apply`
5. **Commit both files**: Schema + migration together

### Production Deployment

Migrations are **automatically applied** during Vercel deployment. No manual intervention required!

📖 **[Complete Migration Guide](docs/MIGRATION_GUIDE.md)** - Detailed documentation with troubleshooting

---

## Development

```bash
# Development server
bun run dev

# Build for production
bun run build

# Run tests
bun run test

# Lint and format
bun run lint
bun run format:write
```

## Database

```bash
# Database operations
bun run db:studio          # Open Drizzle Studio
bun run db:generate        # Generate migrations
bun run db:migrate         # Apply migrations
```

## Project Structure

```
src/
├── app/                   # Next.js App Router
├── components/            # React components
├── db/                    # Database schema & config
├── hooks/                 # Custom React hooks
├── lib/                   # Utility libraries
└── server/                # Server actions

migrations/                # Database migrations
scripts/                   # Build & deployment scripts
docs/                      # Documentation
```

## Tech Stack

- **Framework**: Next.js 15 with App Router
- **Database**: PostgreSQL with Drizzle ORM
- **UI**: Tailwind CSS + Shadcn/ui + Radix UI
- **State Management**: TanStack Query
- **Authentication**: Better Auth
- **Deployment**: Vercel
- **Runtime**: Bun

## Environment Variables

**🚨 CRITICAL SECURITY REQUIREMENT:**
Before running the application, you MUST configure a secure OAuth state secret. See [Security Configuration Guide](docs/SECURITY.md) for detailed instructions.

```bash
# Database
DATABASE_URL="postgresql://..."

# Authentication & OAuth Security (REQUIRED)
BETTER_AUTH_SECRET="..."              # Use 64-character hex string
OAUTH_STATE_SECRET="..."              # Alternative to BETTER_AUTH_SECRET
BETTER_AUTH_URL="http://localhost:3000"

# Email (optional)
RESEND_API_KEY="..."

# Update Notifications (optional)
ENABLE_VERSION_CHECK="true"           # Enable in development
DISABLE_VERSION_CHECK="true"          # Disable in production
```

**Generate secure secrets:**

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Contributing

1. **Create feature branch** from `dev`
2. **Make changes** with proper migrations
3. **Test locally** with `bun run migrate:apply`
4. **Run validation** with `bun run migrate:validate`
5. **Create pull request** to `dev` branch

Our CI/CD pipeline will automatically:

- ✅ Validate migrations
- ✅ Test on clean database
- ✅ Check for schema drift
- ✅ Apply migrations on deployment
- ✅ Generate build information for update tracking

## License

MIT License - see [LICENSE](LICENSE) for details.
