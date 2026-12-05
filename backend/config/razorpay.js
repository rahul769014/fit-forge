import Razorpay from 'razorpay';
import { env } from './env.js';
import AppError from '../utils/AppError.js';

export function assertTestModeKey(keyId = env.razorpayKeyId) {
  if (keyId && keyId.startsWith('rzp_live_')) {
    throw new AppError(
      'Live Razorpay credentials are blocked. Use Razorpay TEST MODE keys (rzp_test_*) only.',
      500,
      'LIVE_PAYMENT_KEYS_BLOCKED'
    );
  }
}

export function getRazorpayClient() {
  if (!env.razorpayKeyId || !env.razorpayKeySecret) {
    throw new AppError(
      'Razorpay test credentials are not configured on the server.',
      503,
      'PAYMENT_GATEWAY_NOT_CONFIGURED'
    );
  }

  assertTestModeKey(env.razorpayKeyId);

  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}
