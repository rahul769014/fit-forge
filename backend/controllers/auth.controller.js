import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import emailService, { isSmtpConfigured } from '../services/email.service.js';
import {
  AUTH_COOKIE_NAME,
  generateNumericOtp,
  generateRandomToken,
  getAuthCookieOptions,
  getClearAuthCookieOptions,
  hashOtp,
  hashToken,
  signAuthToken,
  timingSafeHashMatch,
} from '../utils/tokens.js';
import {
  validateEmailOnlyInput,
  validateLoginInput,
  validateRegisterInput,
  validateResetPasswordInput,
  validateVerifyOtpInput,
} from '../validators/auth.validator.js';
import { env } from '../config/env.js';

const BCRYPT_ROUNDS = env.nodeEnv === 'test' ? 4 : 12;
const OTP_EXPIRY_MINUTES = 5;
const OTP_TTL_MS = OTP_EXPIRY_MINUTES * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 30;
const OTP_RESEND_COOLDOWN_MS = OTP_RESEND_COOLDOWN_SECONDS * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

function getDevDeliveryMode() {
  if (env.nodeEnv !== 'development') return undefined;
  return isSmtpConfigured() ? 'smtp' : 'dev_terminal';
}

function serializeUser(user) {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    profilePhoto: user.profilePhoto || '',
    role: user.role,
    isEmailVerified: Boolean(user.isEmailVerified),
  };
}

export async function register(req, res, next) {
  try {
    const { fullName, email, password, phone } = validateRegisterInput(req.body);

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return next(
        new AppError('An account with this email already exists.', 409, 'DUPLICATE_EMAIL')
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const rawOtp = generateNumericOtp(6);
    const emailVerificationOtpHash = hashOtp(email, rawOtp);
    const now = Date.now();
    const emailVerificationExpiresAt = new Date(now + OTP_TTL_MS);

    const userData = {
      fullName,
      email,
      passwordHash,
      role: 'member',
      isEmailVerified: false,
      emailVerificationOtpHash,
      emailVerificationExpiresAt,
      emailVerificationAttempts: 0,
      emailVerificationLastSentAt: new Date(now),
    };
    if (phone) {
      userData.phone = phone;
    }

    const user = await User.create(userData);

    try {
      await emailService.sendVerificationEmail({
        to: user.email,
        fullName: user.fullName,
        otp: rawOtp,
        expiresMinutes: OTP_EXPIRY_MINUTES,
      });
    } catch (emailError) {
      const errorCode = emailError?.code || emailError?.name || 'SMTP_ERROR';
      console.error(
        `[auth] Registration verification email failed (${errorCode}): ${emailError?.message || 'Unknown error'}`
      );
      await User.deleteOne({ _id: user._id }).catch(() => {});
      return next(
        new AppError(
          'Unable to deliver verification code right now. Please check email settings and try again.',
          502,
          'EMAIL_DELIVERY_FAILED'
        )
      );
    }

    const deliveryMode = getDevDeliveryMode();
    return res.status(201).json({
      success: true,
      message:
        deliveryMode === 'dev_terminal'
          ? 'Account created. SMTP email is not configured locally—check the backend development terminal for your 6-digit verification code.'
          : 'We have sent a verification code to your email address.',
      data: {
        email: user.email,
        expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        ...(deliveryMode ? { deliveryMode } : {}),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const { email, otp } = validateVerifyOtpInput(req.body);

    const user = await User.findOne({ email }).select(
      '+emailVerificationOtpHash +emailVerificationExpiresAt +emailVerificationAttempts'
    );

    if (!user || user.isEmailVerified) {
      return next(
        new AppError(
          'Verification code is invalid, expired, or already used.',
          400,
          'INVALID_OR_EXPIRED_OTP'
        )
      );
    }

    if (
      !user.emailVerificationOtpHash ||
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt <= new Date()
    ) {
      return next(
        new AppError(
          'Verification code has expired or is invalid. Please request a new OTP.',
          400,
          'INVALID_OR_EXPIRED_OTP'
        )
      );
    }

    const attempts = user.emailVerificationAttempts || 0;
    if (attempts >= OTP_MAX_ATTEMPTS) {
      user.emailVerificationOtpHash = undefined;
      user.emailVerificationExpiresAt = undefined;
      await user.save();
      return next(
        new AppError(
          'Too many incorrect OTP attempts. Please request a new verification code.',
          429,
          'OTP_MAX_ATTEMPTS_EXCEEDED'
        )
      );
    }

    const candidateHash = hashOtp(user.email, otp);
    const isMatch = timingSafeHashMatch(user.emailVerificationOtpHash, candidateHash);

    if (!isMatch) {
      const nextAttempts = attempts + 1;
      user.emailVerificationAttempts = nextAttempts;
      if (nextAttempts >= OTP_MAX_ATTEMPTS) {
        user.emailVerificationOtpHash = undefined;
        user.emailVerificationExpiresAt = undefined;
        await user.save();
        return next(
          new AppError(
            'Too many incorrect OTP attempts. Please request a new verification code.',
            429,
            'OTP_MAX_ATTEMPTS_EXCEEDED'
          )
        );
      }

      await user.save();
      const remaining = OTP_MAX_ATTEMPTS - nextAttempts;
      return next(
        new AppError(
          `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
          400,
          'INVALID_OTP'
        )
      );
    }

    user.isEmailVerified = true;
    user.emailVerificationOtpHash = undefined;
    user.emailVerificationExpiresAt = undefined;
    user.emailVerificationAttempts = 0;
    user.emailVerificationLastSentAt = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully. You can now log in.',
    });
  } catch (error) {
    return next(error);
  }
}

export async function resendVerification(req, res, next) {
  try {
    const { email } = validateEmailOnlyInput(req.body);
    const user = await User.findOne({ email }).select('+emailVerificationLastSentAt');

    if (user && user.isActive && !user.isEmailVerified) {
      const lastSentMs = user.emailVerificationLastSentAt
        ? new Date(user.emailVerificationLastSentAt).getTime()
        : 0;
      const elapsedMs = Date.now() - lastSentMs;

      if (lastSentMs > 0 && elapsedMs < OTP_RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000);
        return next(
          new AppError(
            `Please wait ${waitSeconds} second${waitSeconds === 1 ? '' : 's'} before requesting a new OTP.`,
            429,
            'OTP_RESEND_COOLDOWN'
          )
        );
      }

      const rawOtp = generateNumericOtp(6);
      const now = Date.now();
      user.emailVerificationOtpHash = hashOtp(user.email, rawOtp);
      user.emailVerificationExpiresAt = new Date(now + OTP_TTL_MS);
      user.emailVerificationAttempts = 0;
      user.emailVerificationLastSentAt = new Date(now);
      await user.save();

      try {
        await emailService.sendVerificationEmail({
          to: user.email,
          fullName: user.fullName,
          otp: rawOtp,
          expiresMinutes: OTP_EXPIRY_MINUTES,
        });
      } catch (emailError) {
        const errorCode = emailError?.code || emailError?.name || 'SMTP_ERROR';
        console.error(
          `[auth] Resend verification email failed (${errorCode}): ${emailError?.message || 'Unknown error'}`
        );
        return next(
          new AppError(
            'Unable to send verification code right now. Please check email settings and try again.',
            502,
            'EMAIL_DELIVERY_FAILED'
          )
        );
      }
    }

    const deliveryMode = getDevDeliveryMode();
    return res.status(200).json({
      success: true,
      message:
        deliveryMode === 'dev_terminal'
          ? 'Fresh verification OTP generated. Because local SMTP is not configured, check the backend development terminal for the 6-digit code.'
          : 'If the account exists and is unverified, a new verification code has been sent to your email address.',
      data: {
        expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
        resendCooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        ...(deliveryMode ? { deliveryMode } : {}),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, rememberMe } = validateLoginInput(req.body);
    const user = await User.findOne({ email }).select('+passwordHash');

    if (!user) {
      return next(
        new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS')
      );
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return next(
        new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS')
      );
    }

    if (!user.isActive) {
      return next(
        new AppError('This account is currently inactive.', 403, 'ACCOUNT_INACTIVE')
      );
    }

    if (!user.isEmailVerified) {
      return next(
        new AppError(
          'Please verify your email address before logging in.',
          403,
          'EMAIL_NOT_VERIFIED'
        )
      );
    }

    const token = signAuthToken(user, rememberMe);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(rememberMe));

    return res.status(200).json({
      success: true,
      data: {
        user: serializeUser(user),
      },
    });
  } catch (error) {
    return next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

export async function forgotPassword(req, res, next) {
  try {
    const { email } = validateEmailOnlyInput(req.body);
    const user = await User.findOne({ email });

    if (user && user.isActive) {
      const rawResetToken = generateRandomToken(32);
      user.passwordResetTokenHash = hashToken(rawResetToken);
      user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
      await user.save();

      await emailService.sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        resetToken: rawResetToken,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'If an account exists for this email, a reset link has been sent.',
    });
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = validateResetPasswordInput(req.body);
    const tokenHash = hashToken(token);

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt +passwordHash');

    if (!user) {
      return next(
        new AppError(
          'Password reset link is invalid, expired, or has already been used.',
          400,
          'INVALID_OR_EXPIRED_RESET_TOKEN'
        )
      );
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please log in.',
    });
  } catch (error) {
    return next(error);
  }
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: serializeUser(req.user),
    },
  });
}
