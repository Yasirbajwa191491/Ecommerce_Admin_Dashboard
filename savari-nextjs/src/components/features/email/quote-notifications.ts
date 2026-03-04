import { getPublicOperatorSettings } from '../../../server/operator_settings';
import { sendEmail } from '../../../server/services/email';

interface QuoteAcceptanceParams {
    operatorId: string;
    jobId: number;
    customerName: string;
    jobReference: string;
    totalPrice: number;
    currency: string;
    jobDate: Date;
    collectionAddress?: string;
    destinationAddress?: string;
    pdfAttachment?: Buffer;
    jobUrl: string;
}

interface QuoteDeclineParams {
    operatorId: string;
    jobId: number;
    customerName: string;
    jobReference: string;
    declineReason: string;
    totalPrice: number;
    currency: string;
    jobDate: Date;
    collectionAddress?: string;
    destinationAddress?: string;
    jobUrl: string;
}

export async function sendQuoteAcceptanceNotification(params: QuoteAcceptanceParams) {
    try {
        // Get operator settings to check if sales email is configured
        const operatorSettings = await getPublicOperatorSettings(params.operatorId);

        if (!operatorSettings?.salesEmail) {
            return { success: true, message: "No sales email configured" };
        }

        const subject = `🎉 Quote Accepted - ${params.jobReference} by ${params.customerName}`;

        const html = `
            <html>
                <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <div style="background-color: #10b981; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px;">🎉 Quote Accepted!</h1>
                    </div>
                    
                    <div style="background-color: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                        <h2 style="color: #1f2937; margin-top: 0;">Quote Details</h2>
                        
                        <div style="background-color: white; padding: 15px; border-radius: 6px; margin: 15px 0;">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Customer:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.customerName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Job Reference:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.jobReference}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Total Price:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280; font-weight: bold;">${params.currency}${params.totalPrice.toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Job Date:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.jobDate.toLocaleDateString('en-GB')}</td>
                                </tr>
                                ${params.collectionAddress ? `
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Collection:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.collectionAddress}</td>
                                </tr>
                                ` : ''}
                                ${params.destinationAddress ? `
                                <tr>
                                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Destination:</td>
                                    <td style="padding: 8px 0; color: #6b7280;">${params.destinationAddress}</td>
                                </tr>
                                ` : ''}
                            </table>
                        </div>

                        <div style="margin: 25px 0; text-align: center;">
                            <a href="${params.jobUrl}" 
                               style="display: inline-block; background-color: #3b82f6; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-size: 16px; font-weight: 500; transition: background-color 0.2s;">
                                View Job Details
                            </a>
                        </div>
                        
                        <p style="color: #6b7280; font-size: 14px; margin-top: 30px; text-align: center;">
                            This quote has been automatically converted to a booking. The customer will receive confirmation details separately.
                        </p>
                    </div>
                </body>
            </html>
        `;

        const emailOptions = {
            to: operatorSettings.salesEmail,
            subject,
            html,
            operatorId: params.operatorId,
            emailType: 'quote' as const,
            attachments: params.pdfAttachment ? [{
                filename: `quote-${params.jobReference}.pdf`,
                content: params.pdfAttachment,
                contentType: 'application/pdf'
            }] : undefined
        };

        const result = await sendEmail(emailOptions);
        return result;
    } catch (error) {
        console.error(`Failed to send quote acceptance notification for job ${params.jobId}:`, error);
        return { success: false, error };
    }
}

export async function sendQuoteDeclineNotification(params: QuoteDeclineParams) {
    try {
        // Get operator settings to check if sales email is configured
        const operatorSettings = await getPublicOperatorSettings(params.operatorId);

        if (!operatorSettings?.salesEmail) {
            return { success: true, message: "No sales email configured" };
        }

        const subject = `❌ Quote Declined - ${params.jobReference} by ${params.customerName}`;

        const html = `
            <html>
                <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                    <div style="background-color: #ef4444; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
                        <h1 style="margin: 0; font-size: 24px;">❌ Quote Declined</h1>
                    </div>
                    
                    <div style="background-color: #f9fafb; padding: 20px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
                        <h2 style="color: #1f2937; margin-top: 0;">Quote Details</h2>
                        
                        <div style="background-color: white; padding: 15px; border-radius: 6px; margin: 15px 0;">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Customer:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.customerName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Job Reference:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.jobReference}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Total Value:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.currency}${params.totalPrice.toFixed(2)}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Job Date:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.jobDate.toLocaleDateString()}</td>
                                </tr>
                                ${params.collectionAddress ? `
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Collection:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.collectionAddress}</td>
                                </tr>
                                ` : ''}
                                ${params.destinationAddress ? `
                                <tr>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; font-weight: bold; color: #374151;">Destination:</td>
                                    <td style="padding: 8px 0; border-bottom: 1px solid #e5e7eb; color: #6b7280;">${params.destinationAddress}</td>
                                </tr>
                                ` : ''}
                                <tr>
                                    <td style="padding: 8px 0; font-weight: bold; color: #374151;">Decline Reason:</td>
                                    <td style="padding: 8px 0; color: #ef4444; font-weight: 500;">${params.declineReason}</td>
                                </tr>
                            </table>
                        </div>

                        <div style="margin: 25px 0; text-align: center;">
                            <a href="${params.jobUrl}" 
                               style="display: inline-block; background-color: #6b7280; color: white; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-size: 16px; font-weight: 500; transition: background-color 0.2s;">
                                View Job Details
                            </a>
                        </div>
                        
                        <div style="background-color: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 6px; margin: 20px 0;">
                            <p style="color: #92400e; margin: 0; font-size: 14px;">
                                <strong>💡 Follow-up suggestion:</strong> Consider reaching out to the customer to understand their concerns and potentially offer an alternative solution.
                            </p>
                        </div>
                    </div>
                </body>
            </html>
        `;

        const emailOptions = {
            to: operatorSettings.salesEmail,
            subject,
            html,
            operatorId: params.operatorId,
            emailType: 'quote' as const
        };

        const result = await sendEmail(emailOptions);
        return result;
    } catch (error) {
        console.error(`Failed to send quote decline notification for job ${params.jobId}:`, error);
        return { success: false, error };
    }
} 