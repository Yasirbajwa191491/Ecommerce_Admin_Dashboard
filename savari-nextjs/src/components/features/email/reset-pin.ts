interface ResetPinOTPEmailProps {
    otp: string;
}

export const ResetPinOTPEmail = ({ otp }: ResetPinOTPEmailProps) => {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Reset Your Driver PIN</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
        .code { font-size: 32px; font-weight: 700; letter-spacing: 4px; color: #2563eb; margin: 20px 0; }
        .footer { margin-top: 30px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <h1>Reset Your Driver PIN</h1>
      <p>Use the 6-digit code below in your Savari Driver app to reset your login PIN. The code will expire in 15 minutes.</p>
      <div class="code">${otp}</div>
      <p>If you didn't request this, you can safely ignore this email.</p>
      <div class="footer">
        <p>© ${new Date().getFullYear()} Savari. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
};

export const ResetPinConfirmationEmail = () => {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>PIN Reset Successful</title>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
        .footer { margin-top: 30px; font-size: 12px; color: #666; }
      </style>
    </head>
    <body>
      <h1>Your Driver PIN Has Been Reset</h1>
      <p>Your Savari Driver login PIN was changed successfully. If you did not make this change, please contact support immediately.</p>
      <div class="footer">
        <p>© ${new Date().getFullYear()} Savari. All rights reserved.</p>
      </div>
    </body>
    </html>
  `;
}; 