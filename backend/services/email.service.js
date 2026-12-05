import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function isSmtpConfigured() {
  return Boolean(env.emailHost?.trim() && env.emailUser?.trim() && env.emailPass?.trim());
}

function logDevAuthSecret(kind, to, detailLines = []) {
  if (env.nodeEnv === 'development' && !isSmtpConfigured()) {
    console.log(`\n[dev-email] ${kind} for ${to}:`);
    detailLines.forEach((line) => console.log(`[dev-email] ${line}`));
    console.log('');
  }
}

function logEmailError(subject, error) {
  const errorCode = error?.code || error?.responseCode || error?.name || 'SMTP_ERROR';
  console.error(
    `[email] Delivery failed for "${subject}" (${errorCode}): ${error?.message || 'Unknown mail transport error'}`
  );
}

function createTransporter() {
  if (isSmtpConfigured()) {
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
      'SMTP email service is not configured in production (set EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASS, and EMAIL_FROM).'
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
      const transporter = createTransporter();
      return await transporter.sendMail({
        from: env.emailFrom || env.emailUser || 'no-reply@fitforge.local',
        to,
        subject,
        text,
        html,
      });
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
