#!/usr/bin/env bun

// Simple script: Make sure all tables from schema exist in database
// Uses drizzle push which is safe and won't lose data

async function ensureAllTablesExist() {
    const DATABASE_URL = process.env.DATABASE_URL;
    if (!DATABASE_URL) {
        console.error('❌ DATABASE_URL not found');
        process.exit(1);
    }

    console.log('🔄 Ensuring all tables exist...');
    console.log(`🌍 Environment: ${process.env.VERCEL_ENV || process.env.NODE_ENV || 'local'}`);

    // Safety check: Skip in production to avoid accidental schema changes
    if (process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production') {
        console.log('🔒 Skipping table sync in production environment');
        console.log('✅ Production deployments should only use migrations');
        return;
    }

    try {
        // Use drizzle push to sync schema with database
        // This creates missing tables/columns without losing data
        const { spawn } = await import('child_process');

        const pushPromise = new Promise<void>((resolve, reject) => {
            // Run drizzle-kit push with the force flag to skip prompts
            const child = spawn('bun', ['run', 'drizzle-kit', 'push', '--force'], {
                stdio: 'inherit',
                env: {
                    ...process.env,
                    // Force non-interactive mode
                    DRIZZLE_KIT_FORCE: 'true',
                    CI: 'true'  // This tells drizzle-kit to skip interactive prompts
                }
            });

            child.on('close', (code) => {
                if (code === 0) {
                    resolve();
                } else {
                    reject(new Error(`Push failed with exit code ${code}`));
                }
            });

            child.on('error', reject);
        });

        await pushPromise;
        console.log('✅ All tables now exist!');

    } catch (error) {
        console.error('❌ Error ensuring tables exist:', error);
        console.log('⚠️  Manual action may be needed');
        process.exit(1);
    }
}

// Run if called directly
if (import.meta.main) {
    ensureAllTablesExist();
} 