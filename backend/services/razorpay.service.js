import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { getRazorpayClient } from '../config/razorpay.js';

function timingSafeHexCompare(expectedHex, receivedHex) {
  if (typeof expectedHex !== 'string' || typeof receivedHex !== 'string') {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(receivedHex, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

const razorpayService = {
  async createOrder({ amountInPaise, currency = 'INR', receipt, notes = {} }) {
    const client = getRazorpayClient();
    return client.orders.create({
      amount: amountInPaise,
      currency,
      receipt,
      notes,
    });
  },

  verifyCheckoutSignature({
    orderId,
    paymentId,
    signature,
    secret = env.razorpayKeySecret,
  }) {
    if (!secret) {
      return false;
    }
    const expected = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    return timingSafeHexCompare(expected, signature);
  },

  verifyWebhookSignature({
    rawBody,
    signature,
    webhookSecret = env.razorpayWebhookSecret,
  }) {
    if (!webhookSecret || !rawBody || !signature) {
      return false;
    }
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    return timingSafeHexCompare(expected, signature);
  },
};

export default razorpayService;
