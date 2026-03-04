#!/usr/bin/env node

/**
 * Simple Migration Script for Savari TMS
 * Cross-platform migration management
 */

import { execSync } from 'child_process';

const command = process.argv[2] || 'help';

function runCommand(cmd: string) {
    try {
        execSync(cmd, { stdio: 'inherit' });
    } catch (error) {
        console.error(`Error running command: ${cmd}`);
        process.exit(1);
    }
}

switch (command.toLowerCase()) {
    case 'generate':
        console.log('Generating migration...');
        runCommand('bun run drizzle-kit generate');
        break;
    case 'apply':
        console.log('Applying migrations...');
        runCommand('bun run drizzle-kit migrate');
        break;
    case 'push':
        console.log('Pushing schema changes...');
        runCommand('bun run drizzle-kit push');
        break;
    case 'studio':
        console.log('Opening Drizzle Studio...');
        runCommand('bun run drizzle-kit studio');
        break;
    case 'help':
    default:
        console.log('Migration Management Script for Savari TMS');
        console.log('');
        console.log('Usage: node scripts/migrate.js [command]');
        console.log('');
        console.log('Commands:');
        console.log('  generate    Generate a new migration from schema changes');
        console.log('  apply       Apply pending migrations to the database');
        console.log('  push        Push schema changes directly to database');
        console.log('  studio      Open Drizzle Studio');
        console.log('  help        Show this help message');
        console.log('');
        console.log('Examples:');
        console.log('  node scripts/migrate.js generate');
        console.log('  node scripts/migrate.js apply');
        break;
} 