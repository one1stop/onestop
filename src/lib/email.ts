/**
 * src/lib/email.ts
 *
 * Server-only email helpers supporting:
 * 1. Nodemailer (Gmail / Custom SMTP)
 * 2. Resend API (Fallback)
 *
 * Env vars for Gmail / SMTP:
 *   EMAIL_USER or GMAIL_USER - your email (e.g. your-email@gmail.com)
 *   EMAIL_PASS or GMAIL_APP_PASSWORD - 16-character Google App Password
 *
 * Optional Custom SMTP:
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE (true/false)
 *
 * Env vars for Resend:
 *   RESEND_API_KEY, RESEND_FROM_EMAIL
 */

import nodemailer from 'nodemailer';

const APP_NAME = 'OneStop';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Gmail / SMTP credentials
const SMTP_USER = process.env.EMAIL_USER || process.env.GMAIL_USER;
const SMTP_PASS = process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD;
const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT) || 465;
const SMTP_SECURE = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : SMTP_PORT === 465;

// Resend credentials
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL;
const RESEND_API_URL = 'https://api.resend.com/emails';

// ---------------------------------------------------------------------------
// Internal helper — sends via Nodemailer or Resend
// ---------------------------------------------------------------------------
async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  // 1. Prefer Nodemailer if SMTP/Gmail credentials are provided
  if (SMTP_USER && SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_SECURE,
        auth: {
          user: SMTP_USER,
          pass: SMTP_PASS,
        },
      });

      await transporter.sendMail({
        from: `"${APP_NAME}" <${SMTP_USER}>`,
        to,
        subject,
        html,
      });

      console.log(`[email] Sent email via Nodemailer to ${to}: "${subject}"`);
      return;
    } catch (err: any) {
      console.error('[email] Nodemailer error:', err);
      throw new Error(`Failed to send email via SMTP: ${err.message}`);
    }
  }

  // 2. Fallback to Resend if configured
  if (RESEND_API_KEY) {
    if (!RESEND_FROM_EMAIL) {
      throw new Error('RESEND_FROM_EMAIL environment variable is not configured.');
    }

    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: RESEND_FROM_EMAIL, to, subject, html }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`[email] Resend API error ${res.status}: ${body}`);
      throw new Error('Failed to send email via Resend.');
    }

    console.log(`[email] Sent email via Resend to ${to}: "${subject}"`);
    return;
  }

  // 3. Development fallback when no credentials are provided
  console.warn('[email] No email service configured (Nodemailer or Resend).');
  console.info(`[email] [DEV SIMULATION] To: ${to} | Subject: "${subject}"`);
}

// ---------------------------------------------------------------------------
// Email: Verification code
// ---------------------------------------------------------------------------
export async function sendVerificationEmail(
  to: string,
  name: string,
  code: string,
  expiresMinutes = 15
): Promise<void> {
  const subject = `Your ${APP_NAME} verification code: ${code}`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:40px auto;">
    <tr>
      <td style="background:#111113;border:1px solid #27272a;border-radius:16px;padding:40px;">

        <!-- Logo row -->
        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
          <tr>
            <td>
              <span style="display:inline-flex;align-items:center;gap:8px;">
                <span style="display:inline-block;width:32px;height:32px;background:#7c3aed;border-radius:8px;text-align:center;line-height:32px;font-weight:700;font-size:16px;color:#fff;">O</span>
                <span style="font-weight:700;font-size:18px;color:#fff;letter-spacing:-0.5px;">${APP_NAME}</span>
              </span>
            </td>
          </tr>
        </table>

        <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#fff;">Verify your email address</h1>
        <p style="margin:0 0 24px;color:#a1a1aa;font-size:14px;line-height:1.6;">
          Hi ${name}, use the code below to verify your ${APP_NAME} account.
          This code expires in <strong style="color:#e4e4e7;">${expiresMinutes} minutes</strong>.
        </p>

        <!-- Code box -->
        <div style="background:#18181b;border:1px solid #3f3f46;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:2px;color:#71717a;">Verification Code</p>
          <p style="margin:0;font-size:40px;font-weight:800;letter-spacing:12px;color:#a78bfa;font-family:'Courier New',monospace;">${code}</p>
        </div>

        <p style="margin:0 0 24px;color:#71717a;font-size:13px;line-height:1.6;">
          Enter this code on the verification page at
          <a href="${APP_URL}/verify-email" style="color:#7c3aed;text-decoration:none;">${APP_URL}/verify-email</a>.
          If you did not create an account, you can safely ignore this email.
        </p>

        <hr style="border:none;border-top:1px solid #27272a;margin:0 0 24px;">
        <p style="margin:0;color:#52525b;font-size:12px;">© ${new Date().getFullYear()} ${APP_NAME}. Built for developers.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail(to, subject, html);
}

// ---------------------------------------------------------------------------
// Email: Password reset code
// ---------------------------------------------------------------------------
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  code: string,
  expiresMinutes = 10
): Promise<void> {
  const subject = `Reset your ${APP_NAME} password`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#09090b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:40px auto;">
    <tr>
      <td style="background:#111113;border:1px solid #27272a;border-radius:16px;padding:40px;">

        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
          <tr>
            <td>
              <span style="display:inline-flex;align-items:center;gap:8px;">
                <span style="display:inline-block;width:32px;height:32px;background:#7c3aed;border-radius:8px;text-align:center;line-height:32px;font-weight:700;font-size:16px;color:#fff;">O</span>
                <span style="font-weight:700;font-size:18px;color:#fff;letter-spacing:-0.5px;">${APP_NAME}</span>
              </span>
            </td>
          </tr>
        </table>

        <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#fff;">Reset your password</h1>
        <p style="margin:0 0 24px;color:#a1a1aa;font-size:14px;line-height:1.6;">
          Hi ${name}, we received a request to reset your ${APP_NAME} password.
          Use the code below — it expires in <strong style="color:#e4e4e7;">${expiresMinutes} minutes</strong>.
        </p>

        <div style="background:#18181b;border:1px solid #3f3f46;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px;">
          <p style="margin:0 0 8px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:2px;color:#71717a;">Reset Code</p>
          <p style="margin:0;font-size:40px;font-weight:800;letter-spacing:12px;color:#a78bfa;font-family:'Courier New',monospace;">${code}</p>
        </div>

        <p style="margin:0 0 24px;color:#71717a;font-size:13px;line-height:1.6;">
          Enter this code at
          <a href="${APP_URL}/reset-password" style="color:#7c3aed;text-decoration:none;">${APP_URL}/reset-password</a>.
          If you did not request a password reset, please ignore this email — your password will not be changed.
        </p>

        <hr style="border:none;border-top:1px solid #27272a;margin:0 0 24px;">
        <p style="margin:0;color:#52525b;font-size:12px;">© ${new Date().getFullYear()} ${APP_NAME}. Built for developers.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  await sendEmail(to, subject, html);
}
