#!/usr/bin/env node

/**
 * Database Connection Test Script
 * Use this to verify your DATABASE_URL is working correctly
 */

const { neon } = require('@neondatabase/serverless');

async function testConnection() {
    console.log('🔍 Testing database connection...');
    console.log('NODE_ENV:', process.env.NODE_ENV || 'development');

    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
        console.error('❌ DATABASE_URL environment variable is not set');
        process.exit(1);
    }

    // Mask password in URL for logging
    const maskedUrl = databaseUrl.replace(/:[^:@]*@/, ':****@');
    console.log('🔗 Connecting to:', maskedUrl);

    try {
        const sql = neon(databaseUrl);

        // Test basic connection
        console.log('⏳ Testing connection...');
        const result = await sql`SELECT NOW() as current_time, current_user as user_name, current_database() as database_name`;

        console.log('✅ Connection successful!');
        console.log('📊 Connection details:');
        console.log('  - Current time:', result[0].current_time);
        console.log('  - Connected as user:', result[0].user_name);
        console.log('  - Database name:', result[0].database_name);

        // Test session table (the one that's failing)
        console.log('⏳ Testing session table access...');
        const sessionTest = await sql`SELECT COUNT(*) as count FROM session LIMIT 1`;
        console.log('✅ Session table accessible. Row count:', sessionTest[0].count);

        console.log('🎉 All tests passed! Database connection is working correctly.');

    } catch (error) {
        console.error('❌ Database connection failed!');
        console.error('Error details:', error.message);

        if (error.message.includes('password authentication failed')) {
            console.log('\n🔧 Troubleshooting tips:');
            console.log('1. Check that your DATABASE_URL is correct');
            console.log('2. Verify your Neon database credentials in the Neon Console');
            console.log('3. Make sure you\'re using the correct connection string for your environment');
            console.log('4. If this is production, check your Vercel environment variables');
        }

        process.exit(1);
    }
}

testConnection(); 