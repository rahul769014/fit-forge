import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

export function validateCreateOrderInput(body = {}) {
  const planId = typeof body.planId === 'string' ? body.planId.trim() : '';
  if (!mongoose.isValidObjectId(planId)) {
    throw new AppError('A valid planId is required.', 400, 'VALIDATION_ERROR');
  }
  return { planId };
}

export function validateVerifyPaymentInput(body = {}) {
  const razorpayOrderId =
    typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const razorpayPaymentId =
    typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const razorpaySignature =
    typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new AppError(
      'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.',
      400,
      'VALIDATION_ERROR'
    );
  }

  return { razorpayOrderId, razorpayPaymentId, razorpaySignature };
}

export function validateCancelOrFailInput(body = {}) {
  const razorpayOrderId =
    typeof body.razorpayOrderId === 'string' ? body.razorpayOrderId.trim() : '';
  const outcome = typeof body.outcome === 'string' ? body.outcome.trim() : '';
  const reason =
    typeof body.reason === 'string' ? body.reason.trim().slice(0, 300) : undefined;

  if (!razorpayOrderId) {
    throw new AppError('razorpayOrderId is required.', 400, 'VALIDATION_ERROR');
  }
  if (outcome !== 'cancelled' && outcome !== 'failed') {
    throw new AppError(
      'outcome must be either cancelled or failed.',
      400,
      'VALIDATION_ERROR'
    );
  }

  return { razorpayOrderId, outcome, reason };
}
