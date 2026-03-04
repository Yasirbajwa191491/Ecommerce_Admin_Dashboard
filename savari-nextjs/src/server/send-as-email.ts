'use server';

import { eq } from "drizzle-orm";
import { sendTemplateEmail } from "~/components/features/email/email-templates";
import { db } from "~/db/drizzle";
import { invoices } from "~/db/schema/invoice-schema";
import { generateQuotePDF } from "~/lib/pdf/puppeteer-service";
import type { TemplateEmailParams } from "~/lib/types/email";
import { getInvoiceById } from "~/server/invoices";
import { getJobById } from "~/server/jobs";
import { getOperatorSettings } from "~/server/operator_settings";

export async function sendEmailAction(formData: FormData) {
    try {
        const attachments: File[] = [];
        let index = 0;
        while (true) {
            const file = formData.get(`attachments[${index}]`) as File | null;
            if (!file || file.name === 'undefined') break;
            attachments.push(file);
            index++;
        }

        let emailAttachments = await Promise.all(
            attachments.map(async (file) => ({
                filename: file.name,
                content: Buffer.from(await file.arrayBuffer())
            }))
        );

        const emailType = (formData.get('emailType') as 'booking' | 'quote' | 'invoice' | 'general') || 'general';
        const invoiceId = formData.get('invoiceId') as string | null;

        let emailParams: TemplateEmailParams = {
            to: formData.get('to') as string,
            subject: formData.get('subject') as string,
            html: formData.get('html') as string,
            cc: formData.get('cc') as string || undefined,
            bcc: formData.get('bcc') as string || undefined,
            attachments: emailAttachments.length > 0 ? emailAttachments : undefined,
            emailType
        };

        // Special handling for invoice emails
        if (emailType === 'invoice' && invoiceId) {
            try {
                // Get invoice data with business information
                const invoiceData = await getInvoiceById(parseInt(invoiceId));
                const operatorSettings = await getOperatorSettings();

                if (invoiceData && operatorSettings) {
                    // Generate booking confirmation PDF for all jobs in the invoice
                    if (invoiceData.items && invoiceData.items.length > 0) {
                        for (const item of invoiceData.items) {
                            if (item.jobId) {
                                try {
                                    const jobResult = await getJobById(item.jobId);
                                    if (jobResult?.success && jobResult.data) {
                                        const pdfBuffer = await generateQuotePDF({
                                            job: jobResult.data,
                                            operatorData: operatorSettings,
                                            type: 'booking'
                                        });

                                        // Add booking confirmation as attachment
                                        emailAttachments.push({
                                            filename: `Booking-Confirmation-${jobResult.data.prefix || item.jobId}.pdf`,
                                            content: Buffer.from(pdfBuffer)
                                        });

                                        break; // Only attach one booking confirmation for the main job
                                    }
                                } catch (pdfError) {
                                    console.error('❌ Failed to generate booking confirmation PDF:', pdfError);
                                    // Continue without PDF if generation fails
                                }
                            }
                        }
                    }

                    // Set up proper CC/BCC logic for invoice emails
                    const customerEmail = invoiceData.customer?.email;
                    const businessEmail = invoiceData.business?.email;
                    const accountsEmail = operatorSettings.accountsEmail;

                    let ccEmails: string[] = [];
                    let bccEmails: string[] = [];

                    // Add existing CC if provided
                    if (emailParams.cc) {
                        ccEmails.push(emailParams.cc);
                    }

                    // Add existing BCC if provided  
                    if (emailParams.bcc) {
                        bccEmails.push(emailParams.bcc);
                    }

                    // If sending to business, CC the customer (if different)
                    if (businessEmail && emailParams.to === businessEmail && customerEmail && customerEmail !== businessEmail) {
                        ccEmails.push(customerEmail);
                    }

                    // If sending to customer and business exists, CC the business
                    if (customerEmail && emailParams.to === customerEmail && businessEmail && businessEmail !== customerEmail) {
                        ccEmails.push(businessEmail);
                    }

                    // Always BCC accounts email if available and different from TO/CC
                    if (accountsEmail &&
                        emailParams.to !== accountsEmail &&
                        !ccEmails.includes(accountsEmail)) {
                        bccEmails.push(accountsEmail);
                    }

                    // Update email params with enhanced attachments and CC/BCC
                    emailParams.attachments = emailAttachments.length > 0 ? emailAttachments : undefined;
                    emailParams.cc = ccEmails.length > 0 ? ccEmails.join(', ') : undefined;
                    emailParams.bcc = bccEmails.length > 0 ? bccEmails.join(', ') : undefined;
                }
            } catch (enhancementError) {
                console.error('❌ Failed to enhance invoice email:', enhancementError);
                // Continue with original email params if enhancement fails
            }
        }

        console.log('📧 Sending email with params:', {
            to: emailParams.to,
            subject: emailParams.subject,
            emailType: emailParams.emailType,
            hasAttachments: emailParams.attachments && emailParams.attachments.length > 0,
            attachmentCount: emailParams.attachments?.length || 0
        });

        const emailResult = await sendTemplateEmail(emailParams);

        console.log('📧 Email sending result:', emailResult);

        if (!emailResult.success) {
            console.error('❌ Email sending failed from template service:', emailResult.error);

            // Properly handle different types of errors
            let errorMessage = 'Unknown error occurred';
            if (emailResult.error instanceof Error) {
                errorMessage = emailResult.error.message;
            } else if (typeof emailResult.error === 'string') {
                errorMessage = emailResult.error;
            } else if (emailResult.error && typeof emailResult.error === 'object') {
                // Handle Resend API error objects
                if ('message' in emailResult.error && typeof emailResult.error.message === 'string') {
                    errorMessage = emailResult.error.message;
                } else if ('name' in emailResult.error && 'message' in emailResult.error &&
                    typeof emailResult.error.name === 'string' && typeof emailResult.error.message === 'string') {
                    errorMessage = `${emailResult.error.name}: ${emailResult.error.message}`;
                } else {
                    errorMessage = JSON.stringify(emailResult.error);
                }
            }

            return {
                success: false,
                message: `Email sending failed: ${errorMessage}`
            };
        }

        console.log('✅ Email sent successfully via template service');

        // If this is an invoice email, mark the invoice as sent
        if (emailType === 'invoice' && invoiceId) {
            try {
                const invoiceIdNum = parseInt(invoiceId, 10);
                if (!isNaN(invoiceIdNum)) {
                    await db
                        .update(invoices)
                        .set({ sentAt: new Date() })
                        .where(eq(invoices.id, invoiceIdNum));
                }
            } catch (updateError) {
                console.error('❌ Failed to mark invoice as sent:', updateError);
                // Don't fail the email sending if we can't update the invoice
            }
        }

        return { success: true, message: "Email sent successfully" };
    } catch (error) {
        console.error('❌ Email sending failed:', error);
        return {
            success: false,
            message: error instanceof Error ? error.message : "Failed to send email"
        };
    }
}