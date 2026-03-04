// lib/email.ts
import { Resend } from 'resend';

const resend = new Resend(process.env.RESEND_API_KEY);

interface EmailAttachment {
    filename: string;
    content: Buffer | string;
    contentType?: string;
}

interface SendEmailOptions {
    to: string;
    subject: string;
    html: string;
    cc?: string;
    bcc?: string;
    from?: string;
    attachments?: any[];
    operatorId?: string; // Add operatorId to fetch sales email
    emailType?: 'booking' | 'quote' | 'invoice' | 'general'; // Add email type to determine CC behavior
}

export async function sendEmail(options: SendEmailOptions) {
    console.log('📧 Starting email send process:', {
        to: options.to,
        subject: options.subject,
        emailType: options.emailType,
        operatorId: options.operatorId,
        hasAttachments: options.attachments && options.attachments.length > 0,
        attachmentCount: options.attachments?.length || 0
    });

    // Validate RESEND_API_KEY
    if (!process.env.RESEND_API_KEY) {
        const error = 'RESEND_API_KEY environment variable is not set';
        console.error('❌ Email Error:', error);
        return { success: false, error };
    }

    // Validate recipient email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(options.to)) {
        const error = `Invalid recipient email format: ${options.to}`;
        console.error('❌ Email Error:', error);
        return { success: false, error };
    }

    // Helper function to deduplicate and validate email lists
    function deduplicateEmails(emailString?: string): string | undefined {
        if (!emailString) return undefined;

        const emails = emailString
            .split(',')
            .map(email => email.trim())
            .filter(email => email && emailRegex.test(email)); // Filter valid emails only

        // Remove duplicates using Set
        const uniqueEmails = [...new Set(emails)];

        return uniqueEmails.length > 0 ? uniqueEmails.join(', ') : undefined;
    }

    try {
        let fromAddress = options.from;
        let ccEmails: string[] = [];
        let bccEmails: string[] = [];

        // Parse existing CC and BCC emails
        if (options.cc) {
            ccEmails = options.cc.split(',').map(email => email.trim()).filter(email => email && emailRegex.test(email));
        }
        if (options.bcc) {
            bccEmails = options.bcc.split(',').map(email => email.trim()).filter(email => email && emailRegex.test(email));
        }

        // Get operator settings to determine email routing
        if (options.operatorId) {
            try {
                const { getPublicOperatorSettings } = await import('../operator_settings');
                const operatorSettings = await getPublicOperatorSettings(options.operatorId);

                if (operatorSettings) {
                    // Route emails based on type with appropriate FROM and CC addresses
                    switch (options.emailType) {
                        case 'quote':
                            // Quote emails: FROM sales email, CC sales email
                            if (operatorSettings.salesEmail) {
                                if (!fromAddress) fromAddress = operatorSettings.salesEmail;
                                // Add to CC only if not already present
                                if (!ccEmails.includes(operatorSettings.salesEmail)) {
                                    ccEmails.push(operatorSettings.salesEmail);
                                }
                            }
                            break;

                        case 'booking':
                            // Booking emails: FROM booking email, CC booking email
                            if (operatorSettings.bookingEmail) {
                                if (!fromAddress) fromAddress = operatorSettings.bookingEmail;
                                // Add to CC only if not already present
                                if (!ccEmails.includes(operatorSettings.bookingEmail)) {
                                    ccEmails.push(operatorSettings.bookingEmail);
                                }
                            }
                            break;

                        case 'invoice':
                            // Invoice emails: FROM accounts email only
                            // Note: CC/BCC logic is handled in send-as-email.ts for invoices
                            // TO: Customer, CC: Business, BCC: Operator accounts email
                            if (operatorSettings.accountsEmail) {
                                if (!fromAddress) fromAddress = operatorSettings.accountsEmail;

                                console.log('📧 Invoice Email Debug:', {
                                    originalCC: options.cc,
                                    accountsEmail: operatorSettings.accountsEmail,
                                    fromAddress,
                                    note: 'Operator email handled in BCC by send-as-email.ts'
                                });
                            }
                            break;

                        case 'general':
                        default:
                            // General emails: FROM sales email (existing behavior)
                            if (operatorSettings.salesEmail && !fromAddress) {
                                fromAddress = operatorSettings.salesEmail;
                            }
                            break;
                    }
                } else {
                    console.warn('⚠️  Operator settings not found for operatorId:', options.operatorId);
                }
            } catch (error) {
                console.error('❌ Failed to get operator settings:', error);
            }
        }

        // Ensure we have a valid from address
        if (!fromAddress) {
            fromAddress = 'noreply@savari.io'; // Use a valid default email
        }

        // Validate email format
        if (!emailRegex.test(fromAddress)) {
            console.warn('⚠️  Invalid from email format, using fallback:', fromAddress);
            fromAddress = 'noreply@savari.io'; // Fallback to valid format
        }

        // Convert arrays back to strings, ensuring no duplicates
        const finalCC = ccEmails.length > 0 ? ccEmails.join(', ') : undefined;
        const finalBCC = bccEmails.length > 0 ? bccEmails.join(', ') : undefined;

        // EMERGENCY FIX: Deduplicate CC and BCC emails before sending
        const deduplicateEmailString = (emailString?: string): string | undefined => {
            if (!emailString) return undefined;
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            const emails = emailString
                .split(',')
                .map(email => email.trim())
                .filter(email => email && emailRegex.test(email));
            const uniqueEmails = [...new Set(emails)];
            return uniqueEmails.length > 0 ? uniqueEmails.join(', ') : undefined;
        };

        const cleanCC = deduplicateEmailString(finalCC);
        const cleanBCC = deduplicateEmailString(finalBCC);

        console.log('📧 Email configuration ready:', {
            from: fromAddress,
            to: options.to,
            cc: cleanCC,
            bcc: cleanBCC,
            subject: options.subject,
            htmlLength: options.html?.length || 0,
            attachmentCount: options.attachments?.length || 0,
            deduplicationApplied: {
                originalCC: finalCC,
                cleanedCC: cleanCC,
                originalBCC: finalBCC,
                cleanedBCC: cleanBCC
            }
        });

        const response = await resend.emails.send({
            from: fromAddress,
            to: options.to,
            cc: cleanCC,
            bcc: cleanBCC,
            subject: options.subject,
            html: options.html,
            attachments: options.attachments
        });

        console.log('📧 Resend API response:', {
            success: !response.error,
            data: response.data,
            error: response.error
        });

        if (response.error) {
            console.error('❌ Resend API Error:', response.error);

            // Format Resend API error for better error messages
            let formattedError = 'Email service error';
            if (typeof response.error === 'string') {
                formattedError = response.error;
            } else if (response.error && typeof response.error === 'object') {
                if ('message' in response.error && typeof response.error.message === 'string') {
                    formattedError = response.error.message;
                } else {
                    formattedError = JSON.stringify(response.error);
                }
            }

            return {
                success: false,
                error: formattedError
            };
        }

        console.log('✅ Email sent successfully! Email ID:', response.data?.id);
        return { success: true, data: response.data };
    } catch (error) {
        console.error('❌ Email sending exception:', error);

        // Format error message for better display
        let errorMessage = 'Unexpected error occurred';
        if (error instanceof Error) {
            errorMessage = error.message;
        } else if (typeof error === 'string') {
            errorMessage = error;
        } else if (error && typeof error === 'object') {
            if ('message' in error && typeof error.message === 'string') {
                errorMessage = error.message;
            } else {
                errorMessage = JSON.stringify(error);
            }
        }

        return { success: false, error: errorMessage };
    }
}
