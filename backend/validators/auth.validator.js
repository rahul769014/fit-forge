import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validatePasswordValue(password, fieldLabel = 'Password') {
  if (typeof password !== 'string' || password.length < env.minPasswordLength) {
    throw new AppError(
      `${fieldLabel} must be at least ${env.minPasswordLength} characters long.`,
      400,
      'VALIDATION_ERROR'
    );
  }
  if (password.length > 128) {
    throw new AppError(
      `${fieldLabel} cannot exceed 128 characters.`,
      400,
      'VALIDATION_ERROR'
    );
  }
}

export function validateRegisterInput(body = {}) {
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = normalizeEmail(body.email);
  const password = body.password;
  const phone = typeof body.phone === 'string' ? body.phone.trim() : undefined;

  if (fullName.length < 2 || fullName.length > 100) {
    throw new AppError(
      'Full name must be between 2 and 100 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }
  if (!EMAIL_REGEX.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  validatePasswordValue(password, 'Password');

  return { fullName, email, password, phone };
}

export function validateLoginInput(body = {}) {
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const rememberMe = Boolean(body.rememberMe);

  if (!EMAIL_REGEX.test(email) || !password) {
    throw new AppError('Email and password are required.', 400, 'VALIDATION_ERROR');
  }

  return { email, password, rememberMe };
}

export function validateEmailOnlyInput(body = {}) {
  const email = normalizeEmail(body.email);
  if (!EMAIL_REGEX.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  return { email };
}

const OTP_REGEX = /^\d{6}$/;

export function validateVerifyOtpInput(body = {}) {
  const email = normalizeEmail(body.email);
  const otp = typeof body.otp === 'string' ? body.otp.trim() : '';

  if (!EMAIL_REGEX.test(email)) {
    throw new AppError('Please provide a valid email address.', 400, 'VALIDATION_ERROR');
  }
  if (!OTP_REGEX.test(otp)) {
    throw new AppError('Please enter a valid 6-digit verification code.', 400, 'VALIDATION_ERROR');
  }

  return { email, otp };
}

export function validateResetPasswordInput(body = {}) {
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const newPassword = body.newPassword;

  if (!token) {
    throw new AppError('Reset token is required.', 400, 'VALIDATION_ERROR');
  }
  validatePasswordValue(newPassword, 'New password');

  return { token, newPassword };
}
