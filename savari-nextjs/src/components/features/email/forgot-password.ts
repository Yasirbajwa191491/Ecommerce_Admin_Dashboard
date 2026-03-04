
interface PasswordResetEmailProps {
    resetLink: string;
}

export const PasswordResetEmail = ({ resetLink }: PasswordResetEmailProps) => {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Reset Your Password</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
        .button { display: inline-block; padding: 10px 20px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 4px; }
        .footer { margin-top: 30px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <h1>Reset Your Password</h1>
      <p>We received a request to reset your Savari account password. Click the button below to reset it:</p>
      
      <p style="margin: 30px 0;">
        <a href="${resetLink}" style="display: inline-block; background-color: #3b82f6; color: white; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 14px; font-weight: 500; transition: background-color 0.2s;"
             onmouseover="this.style.backgroundColor='#2563eb'" 
             onmouseout="this.style.backgroundColor='#3b82f6'">Reset Password</a>
      </p>
      
      <p>If you didn't request this, please ignore this email. The link will expire in 1 hour.</p>
      
      <div class="footer">
        <p>© ${new Date().getFullYear()} Savari. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
};