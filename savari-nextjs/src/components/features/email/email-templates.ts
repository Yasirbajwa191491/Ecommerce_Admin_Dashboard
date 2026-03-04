
import { sendEmail } from '../../../server/services/email';
import { getUserSessionOrThrow } from '../../../server/services/require-user';

interface EmailAttachment {
    filename: string;
    content: Buffer;
    contentType?: string;
}

interface TemplateEmailParams {
    to: string;
    subject: string;
    html: string;
    cc?: string;
    bcc?: string;
    from?: string;
    attachments?: EmailAttachment[];
    operatorId?: string;
    emailType?: 'booking' | 'quote' | 'invoice' | 'general';
}

export async function sendTemplateEmail(params: TemplateEmailParams) {
    console.log('📧 Template email service started with params:', {
        to: params.to,
        subject: params.subject,
        emailType: params.emailType,
        operatorId: params.operatorId
    });

    // Get operatorId from session if not provided
    let operatorId = params.operatorId;
    if (!operatorId) {
        try {
            const user = await getUserSessionOrThrow();
            operatorId = user.activeOperatorId || undefined;
        } catch (error) {
        }
    }

    const emailOptions = {
        to: params.to,
        subject: params.subject,
        html: params.html,
        cc: params.cc,
        bcc: params.bcc,
        from: params.from, // Don't set a default invalid from address
        attachments: params.attachments,
        operatorId: operatorId, // Pass operatorId to get sales email
        emailType: params.emailType // Pass emailType to get sales email
    };


    console.log('📧 Template email service calling sendEmail with options:', {
        to: emailOptions.to,
        subject: emailOptions.subject,
        operatorId: emailOptions.operatorId,
        emailType: emailOptions.emailType,
        hasAttachments: emailOptions.attachments && emailOptions.attachments.length > 0
    });

    const result = await sendEmail(emailOptions);

    console.log('📧 Template email service result:', result);

    return result;
}