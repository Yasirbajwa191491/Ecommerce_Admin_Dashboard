// src/lib/types/email.ts
export interface TemplateEmailParams {
    to: string;
    subject: string;
    html: string;
    cc?: string;
    bcc?: string;
    from?: string;
    attachments?: Attachment[];
    emailType?: 'booking' | 'quote' | 'invoice' | 'general';
}

export interface EmailSendResult {
    success: boolean;
    message?: string;
    error?: unknown;
}

interface Attachment {
    filename: string;
    content: Buffer;
    contentType?: string;
    encoding?: string;
}