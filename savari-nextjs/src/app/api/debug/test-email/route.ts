import { NextRequest, NextResponse } from 'next/server';
import { sendEmail } from '~/server/services/email';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { to, subject = 'Test Email from Savari' } = body;

        if (!to) {
            return NextResponse.json({
                success: false,
                error: 'Missing "to" email address'
            }, { status: 400 });
        }

        console.log('🧪 Starting email test with:', { to, subject });

        const result = await sendEmail({
            to,
            subject,
            html: `
                <h2>Email Test Successful!</h2>
                <p>This is a test email from Savari to verify email configuration.</p>
                <p><strong>Timestamp:</strong> ${new Date().toISOString()}</p>
                <p>If you received this email, the email system is working correctly.</p>
            `,
            emailType: 'general'
        });

        console.log('🧪 Email test result:', result);

        return NextResponse.json(result);
    } catch (error) {
        console.error('🧪 Email test failed:', error);
        return NextResponse.json({
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error'
        }, { status: 500 });
    }
}

export async function GET() {
    return NextResponse.json({
        message: 'Email test endpoint',
        usage: 'POST with { "to": "test@example.com" } to test email sending'
    });
} 