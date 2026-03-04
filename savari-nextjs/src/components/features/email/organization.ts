// lib/organization.ts
import { sendEmail } from '../../../server/services/email';

interface OrganizationInvitationParams {
  email: string;
  teamName: string;
  invitedByUsername: string;
  inviteLink: string;
}

export async function sendOrganizationInvitation(params: OrganizationInvitationParams) {
  console.log("📧 sendOrganizationInvitation called with:", {
    email: params.email,
    teamName: params.teamName,
    inviteLink: params.inviteLink
  });

  const subject = `You've been invited to join ${params.teamName}`;

  const html = `
    <html>
      <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #1a1a1a;">You've been invited to join ${params.teamName}</h2>
        <p style="color: #333; margin-bottom: 20px;">${params.invitedByUsername} has invited you to join ${params.teamName} on Savari System.</p>
        <p style="color: #333; margin-bottom: 10px;">Click the button below to accept the invitation:</p>
        
        <div style="margin: 20px 0;">
          <a href="${params.inviteLink}" 
             style="display: inline-block; background-color: #3b82f6; color: white; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 14px; font-weight: 500; transition: background-color 0.2s;"
             onmouseover="this.style.backgroundColor='#2563eb'" 
             onmouseout="this.style.backgroundColor='#3b82f6'">
            Accept Invitation
          </a>
        </div>
        
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          If you didn't request this invitation, you can safely ignore this email.
        </p>
      </body>
    </html>
  `;


  try {
    const result = await sendEmail({
      to: params.email,
      subject,
      html,
      from: 'info.savari.io'
    });

    return result;
  } catch (error) {
    throw error;
  }
}