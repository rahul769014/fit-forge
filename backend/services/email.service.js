import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const BREVO_TIMEOUT_MS = 15000;

export function isBrevoConfigured() {
  return Boolean(env.brevoApiKey?.trim());
}

export function isSmtpConfigured() {
  return (
    isBrevoConfigured() ||
    Boolean(env.emailHost?.trim() && env.emailUser?.trim() && env.emailPass?.trim())
  );
}

export function parseFromAddress(rawFrom) {
  const value = String(rawFrom || env.emailFrom || env.emailUser || 'no-reply@fitforge.local').trim();
  const angleMatch = value.match(/^(?:"?([^"]*?)"?\s*)?<([^>\s]+@[^>\s]+)>$/);
  if (angleMatch) {
    return {
      name: angleMatch[1]?.trim() || 'Fit Forge',
      email: angleMatch[2].trim(),
    };
  }
  return {
    name: 'Fit Forge',
    email: value,
  };
}

function logDevAuthSecret(kind, to, detailLines = []) {
  if (env.nodeEnv === 'development' && !isSmtpConfigured()) {
    console.log(`\n[dev-email] ${kind} for ${to}:`);
    detailLines.forEach((line) => console.log(`[dev-email] ${line}`));
    console.log('');
  }
}

// In-memory delivery status for /api/health diagnostics. Never stores secrets, OTPs or recipient addresses.
const emailStatus = {
  lastSuccessAt: null,
  lastError: null,
};

function redactSecrets(message) {
  let safe = String(message || '');
  [env.brevoApiKey, env.emailPass].forEach((secret) => {
    if (secret && secret.trim().length >= 4) {
      safe = safe.split(secret.trim()).join('[redacted]');
    }
  });
  safe = safe.replace(/xkeysib-[A-Za-z0-9-]+/g, '[redacted]');
  safe = safe.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]');
  safe = safe.replace(/\b\d{6}\b/g, '[code]');
  return safe.slice(0, 300);
}

function maskEmail(value) {
  const match = String(value || '').match(/([^<\s"]+)@([^>\s"]+)/);
  if (!match) return null;
  return `${match[1].slice(0, 2)}***@${match[2]}`;
}

export function getEmailDiagnostics() {
  const hasBrevo = isBrevoConfigured();
  const hasSmtp = Boolean(env.emailHost?.trim() && env.emailUser?.trim() && env.emailPass?.trim());
  return {
    provider: hasBrevo ? 'brevo_api' : hasSmtp ? 'smtp' : 'none',
    brevoApiKeySet: hasBrevo,
    smtpConfigured: hasSmtp,
    smtpHost: hasSmtp ? env.emailHost : null,
    smtpPort: hasSmtp ? env.emailPort : null,
    emailFromSet: Boolean(process.env.EMAIL_FROM?.trim()),
    sender: maskEmail(env.emailFrom || env.emailUser),
    staffNotificationEmailSet: Boolean(env.staffNotificationEmail?.trim()),
    lastSuccessAt: emailStatus.lastSuccessAt,
    lastError: emailStatus.lastError,
  };
}

function logEmailError(subject, error) {
  const errorCode = error?.code || error?.responseCode || error?.name || 'EMAIL_ERROR';
  const safeMessage = redactSecrets(error?.message || 'Unknown mail transport error');
  emailStatus.lastError = {
    at: new Date().toISOString(),
    code: String(errorCode),
    message: safeMessage,
  };
  console.error(`[email] Delivery failed for "${subject}" (${errorCode}): ${safeMessage}`);
}

async function sendViaBrevoApi({ to, subject, text, html }) {
  const sender = parseFromAddress(env.emailFrom || env.emailUser);
  const recipients = String(to || '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((email) => ({ email }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BREVO_TIMEOUT_MS);

  try {
    const response = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': env.brevoApiKey.trim(),
      },
      body: JSON.stringify({
        sender,
        to: recipients,
        subject,
        textContent: text,
        htmlContent: html,
      }),
      signal: controller.signal,
    });

    const rawBody = await response.text();
    let parsedBody = null;
    try {
      parsedBody = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsedBody = null;
    }

    if (!response.ok) {
      const detail = parsedBody?.message || parsedBody?.code || rawBody || response.statusText;
      const apiError = new Error(`Brevo API error (${response.status}): ${detail}`);
      apiError.code = `BREVO_${response.status}`;
      throw apiError;
    }

    return {
      messageId: parsedBody?.messageId || 'brevo-api-sent',
      provider: 'brevo_api',
    };
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error(`Brevo API request timed out after ${BREVO_TIMEOUT_MS}ms`);
      timeoutError.code = 'BREVO_TIMEOUT';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function createTransporter() {
  if (env.emailHost?.trim() && env.emailUser?.trim() && env.emailPass?.trim()) {
    return nodemailer.createTransport({
      host: env.emailHost.trim(),
      port: env.emailPort,
      secure: env.emailPort === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth: {
        user: env.emailUser.trim(),
        pass: env.emailPass,
      },
    });
  }

  if (env.nodeEnv === 'production') {
    throw new Error(
      'Email service is not configured in production (set BREVO_API_KEY and EMAIL_FROM, or EMAIL_HOST/EMAIL_PORT/EMAIL_USER/EMAIL_PASS).'
    );
  }

  return nodemailer.createTransport({
    jsonTransport: true,
  });
}

function formatDateLabel(dateValue) {
  if (!dateValue) return 'N/A';
  return new Date(dateValue).toISOString().split('T')[0];
}

const emailService = {
  async sendMail({ to, subject, text, html }) {
    try {
      let result;
      if (isBrevoConfigured()) {
        result = await sendViaBrevoApi({ to, subject, text, html });
      } else {
        const transporter = createTransporter();
        result = await transporter.sendMail({
          from: env.emailFrom || env.emailUser || 'no-reply@fitforge.local',
          to,
          subject,
          text,
          html,
        });
      }
      emailStatus.lastSuccessAt = new Date().toISOString();
      return result;
    } catch (error) {
      logEmailError(subject, error);
      throw error;
    }
  },

  async sendVerificationEmail({ to, fullName, otp, expiresMinutes = 5 }) {
    const result = await this.sendMail({
      to,
      subject: 'Your Fit Forge email verification code',
      text: `Hi ${fullName},\n\nYour Fit Forge verification code is: ${otp}\n\nEnter this 6-digit code on the verification page to activate your account. This code expires in ${expiresMinutes} minutes and can only be used once.`,
      html: `<p>Hi ${fullName},</p><p>Your Fit Forge verification code is:</p><p style="font-size:24px;font-weight:700;letter-spacing:4px;">${otp}</p><p>Enter this 6-digit code on the verification page to activate your account. This code expires in ${expiresMinutes} minutes and can only be used once.</p>`,
    });

    logDevAuthSecret('Email verification OTP', to, [
      `OTP Code: ${otp} (expires in ${expiresMinutes} minutes)`,
    ]);
    return result;
  },

  async sendPasswordResetEmail({ to, fullName, resetToken }) {
    const resetUrl = `${env.appBaseUrl}/reset-password?token=${encodeURIComponent(
      resetToken
    )}`;

    const result = await this.sendMail({
      to,
      subject: 'Reset your Fit Forge password',
      text: `Hi ${fullName},\n\nUse this single-use link to reset your password (valid for 30 minutes):\n${resetUrl}\n\nIf you did not request a password reset, you can ignore this email.`,
      html: `<p>Hi ${fullName},</p><p>Use this single-use link to reset your password (valid for 30 minutes):</p><p><a href="${resetUrl}">Reset Password</a></p><p>If you did not request a password reset, you can ignore this email.</p>`,
    });

    logDevAuthSecret('Password reset link', to, [resetUrl]);
    return result;
  },

  async sendQrRegeneratedEmail({ to, fullName, regeneratedAt }) {
    return this.sendMail({
      to,
      subject: 'Your Fit Forge digital membership QR was regenerated',
      text: `Hi ${fullName},\n\nYour digital membership QR pass was regenerated on ${new Date(
        regeneratedAt
      ).toISOString()}. Your previous QR code is now invalid. Please sign in to your dashboard to view your updated pass.\n\nIf you did not initiate this change, contact gym staff immediately.`,
      html: `<p>Hi ${fullName},</p><p>Your digital membership QR pass was regenerated. Your previous QR code is now invalid. Sign in to your Member Dashboard to view your updated pass.</p>`,
    });
  },

  async sendCancellationSubmittedEmail({ to, fullName, planName }) {
    return this.sendMail({
      to,
      subject: 'Fit Forge membership cancellation request received',
      text: `Hi ${fullName},\n\nWe have received your cancellation request for ${planName}. Gym staff will review it shortly. You can withdraw this pending request from My Membership at any time before it is reviewed.`,
      html: `<p>Hi ${fullName},</p><p>We have received your cancellation request for <strong>${planName}</strong>. Gym staff will review it shortly.</p>`,
    });
  },

  async sendStaffCancellationAlertEmail({
    memberName,
    memberEmail,
    planName,
    endDate,
    reason,
  }) {
    if (!env.staffNotificationEmail) {
      return { skipped: true, reason: 'STAFF_NOTIFICATION_EMAIL not configured' };
    }

    return this.sendMail({
      to: env.staffNotificationEmail,
      subject: `Pending Fit Forge cancellation request — ${memberName}`,
      text: `A member submitted a membership cancellation request.\n\nMember: ${memberName} (${memberEmail})\nPlan: ${planName}\nPaid Period Ends: ${formatDateLabel(
        endDate
      )}\nReason: ${reason || 'None provided'}\n\nPlease review in Staff Verification.`,
      html: `<p>A member submitted a membership cancellation request.</p><ul><li><strong>Member:</strong> ${memberName} (${memberEmail})</li><li><strong>Plan:</strong> ${planName}</li><li><strong>Paid Period Ends:</strong> ${formatDateLabel(
        endDate
      )}</li><li><strong>Reason:</strong> ${reason || 'None provided'}</li></ul>`,
    });
  },

  async sendCancellationApprovedEmail({ to, fullName, planName, effectiveEndDate }) {
    const endLabel = formatDateLabel(effectiveEndDate);
    return this.sendMail({
      to,
      subject: 'Fit Forge membership cancellation approved',
      text: `Hi ${fullName},\n\nYour cancellation request for ${planName} has been approved. Your membership remains active until the end of your current paid period (${endLabel}).`,
      html: `<p>Hi ${fullName},</p><p>Your cancellation request for <strong>${planName}</strong> has been approved. Your membership remains active until the end of your current paid period (<strong>${endLabel}</strong>).</p>`,
    });
  },

  async sendCancellationRejectedEmail({ to, fullName, planName, rejectionReason }) {
    return this.sendMail({
      to,
      subject: 'Fit Forge membership cancellation request update',
      text: `Hi ${fullName},\n\nYour cancellation request for ${planName} was rejected.\nReason: ${rejectionReason}\n\nYour membership remains active.`,
      html: `<p>Hi ${fullName},</p><p>Your cancellation request for <strong>${planName}</strong> was rejected.</p><p><strong>Reason:</strong> ${rejectionReason}</p><p>Your membership remains active.</p>`,
    });
  },
};

export default emailService;
