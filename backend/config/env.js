import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const REQUIRED_IN_PRODUCTION = [
  'MONGODB_URI',
  'CLIENT_URL',
  'JWT_SECRET',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
];

const parsedPort = Number.parseInt(process.env.PORT || '5000', 10);
const parsedMinPassword = Number.parseInt(process.env.MIN_PASSWORD_LENGTH || '8', 10);
const parsedEmailPort = Number.parseInt(process.env.EMAIL_PORT || '587', 10);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.isNaN(parsedPort) ? 5000 : parsedPort,
  mongodbUri: process.env.MONGODB_URI || '',
  frontendUrl: process.env.FRONTEND_URL || '',
  clientUrl: process.env.CLIENT_URL || process.env.FRONTEND_URL || 'http://localhost:5173',
  appBaseUrl: (
    process.env.APP_BASE_URL ||
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    'http://localhost:5173'
  )
    .trim()
    .replace(/\/+$/, ''),
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresSession: process.env.JWT_EXPIRES_SESSION || '24h',
  jwtExpiresRemember: process.env.JWT_EXPIRES_REMEMBER || '30d',
  minPasswordLength: Number.isNaN(parsedMinPassword) || parsedMinPassword < 6 ? 8 : parsedMinPassword,
  emailHost: (process.env.EMAIL_HOST || '').trim(),
  emailPort: Number.isNaN(parsedEmailPort) ? 587 : parsedEmailPort,
  emailUser: (process.env.EMAIL_USER || '').trim(),
  emailPass: (process.env.EMAIL_PASS || '').trim(),
  emailFrom: (
    process.env.EMAIL_FROM ||
    process.env.EMAIL_USER ||
    'no-reply@fitforge.local'
  ).trim(),
  brevoApiKey: (process.env.BREVO_API_KEY || '').trim(),
  staffNotificationEmail: (process.env.STAFF_NOTIFICATION_EMAIL || '').trim(),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
};

export function getAllowedOrigins() {
  const configured = [env.clientUrl, env.frontendUrl]
    .filter(Boolean)
    .flatMap((entry) => entry.split(','))
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (env.nodeEnv === 'development') {
    configured.push('http://localhost:5173', 'http://127.0.0.1:5173');
  }

  return Array.from(new Set(configured));
}

export function getJwtSecret() {
  if (env.jwtSecret) {
    return env.jwtSecret;
  }
  if (env.nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be configured in production.');
  }
  return 'dev-only-jwt-secret-configure-in-env';
}

export function getServiceReadiness() {
  let razorpayMode = 'unconfigured';
  if (env.razorpayKeyId && env.razorpayKeySecret) {
    razorpayMode = env.razorpayKeyId.startsWith('rzp_live_') ? 'live_blocked' : 'test';
  }

  const hasBrevo = Boolean(env.brevoApiKey.trim());
  const hasSmtp = Boolean(
    env.emailHost.trim() && env.emailUser.trim() && env.emailPass.trim()
  );
  const emailProvider = hasBrevo ? 'brevo_api' : hasSmtp ? 'smtp' : 'none';

  return {
    databaseConfigured: Boolean(env.mongodbUri.trim()),
    jwtConfigured: Boolean(env.jwtSecret.trim()),
    emailProvider,
    smtpConfigured: emailProvider !== 'none',
    staffNotificationEmailConfigured: Boolean(env.staffNotificationEmail.trim()),
    razorpayMode,
    razorpayWebhookConfigured: Boolean(env.razorpayWebhookSecret.trim()),
  };
}

export function validateEnv() {
  const missing = REQUIRED_IN_PRODUCTION.filter((key) => {
    if (key === 'CLIENT_URL') {
      return !process.env.CLIENT_URL?.trim() && !process.env.FRONTEND_URL?.trim();
    }
    return !process.env[key]?.trim();
  });

  if (env.nodeEnv === 'production' && missing.length > 0) {
    throw new Error(
      `Missing required environment variables in production: ${missing.join(', ')}`
    );
  }

  return {
    isValid: missing.length === 0,
    missing,
  };
}
