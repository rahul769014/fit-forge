import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env, getJwtSecret } from '../config/env.js';

export const AUTH_COOKIE_NAME = 'fitforge_token';
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function generateRandomToken(byteLength = 32) {
  return crypto.randomBytes(byteLength).toString('hex');
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

export function generateNumericOtp(digits = 6) {
  const max = 10 ** digits;
  return crypto.randomInt(0, max).toString().padStart(digits, '0');
}

export function hashOtp(email, otp) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${normalizedEmail}:${String(otp || '').trim()}`)
    .digest('hex');
}

export function timingSafeHashMatch(expectedHex, actualHex) {
  if (typeof expectedHex !== 'string' || typeof actualHex !== 'string') {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = Buffer.from(actualHex, 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function signAuthToken(user, rememberMe = false) {
  const expiresIn = rememberMe ? env.jwtExpiresRemember : env.jwtExpiresSession;
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      rememberMe: Boolean(rememberMe),
    },
    getJwtSecret(),
    { expiresIn }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function getClearAuthCookieOptions() {
  const isProduction = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
}

export function getAuthCookieOptions(rememberMe = false) {
  const options = getClearAuthCookieOptions();

  if (rememberMe) {
    options.maxAge = THIRTY_DAYS_MS;
  }

  return options;
}
