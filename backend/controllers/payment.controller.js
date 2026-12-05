import MembershipPlan from '../models/MembershipPlan.js';
import Membership from '../models/Membership.js';
import Payment from '../models/Payment.js';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';
import { assertTestModeKey } from '../config/razorpay.js';
import razorpayService from '../services/razorpay.service.js';
import {
  activateOrQueueMembershipFromPayment,
  hasActiveOrQueuedMembership,
} from '../services/membership.service.js';
import {
  validateCancelOrFailInput,
  validateCreateOrderInput,
  validateVerifyPaymentInput,
} from '../validators/payment.validator.js';

function serializePayment(payment) {
  return {
    id: String(payment._id),
    planId: payment.planId?._id ? String(payment.planId._id) : String(payment.planId),
    plan: payment.planId?.name
      ? {
          id: String(payment.planId._id),
          name: payment.planId.name,
          slug: payment.planId.slug,
          durationLabel: payment.planId.durationLabel,
        }
      : undefined,
    membershipId: payment.membershipId ? String(payment.membershipId) : null,
    amountInPaise: payment.amountInPaise,
    currency: payment.currency,
    isRenewal: Boolean(payment.isRenewal),
    razorpayOrderId: payment.razorpayOrderId,
    razorpayPaymentId: payment.razorpayPaymentId || null,
    status: payment.status,
    verificationMethod: payment.verificationMethod || null,
    verifiedAt: payment.verifiedAt || null,
    failureReason: payment.failureReason || null,
    createdAt: payment.createdAt,
  };
}

export async function createOrder(req, res, next) {
  try {
    const { planId } = validateCreateOrderInput(req.body);
    const plan = await MembershipPlan.findOne({ _id: planId, isActive: true });

    if (!plan) {
      return next(new AppError('Membership plan not found or inactive.', 404, 'PLAN_NOT_FOUND'));
    }

    if (!Number.isInteger(plan.priceInPaise) || plan.priceInPaise <= 0) {
      return next(
        new AppError(
          'This membership plan does not have an approved price configured yet.',
          400,
          'PLAN_PRICE_NOT_CONFIGURED'
        )
      );
    }

    const existingActiveOrQueued = await hasActiveOrQueuedMembership(req.user._id);
    const isRenewal = Boolean(existingActiveOrQueued);

    const receipt = `ff_${String(req.user._id).slice(-8)}_${Date.now()}`;
    const order = await razorpayService.createOrder({
      amountInPaise: plan.priceInPaise,
      currency: 'INR',
      receipt,
      notes: {
        userId: String(req.user._id),
        planId: String(plan._id),
        planSlug: plan.slug,
        isRenewal: String(isRenewal),
      },
    });

    const payment = await Payment.create({
      userId: req.user._id,
      planId: plan._id,
      amountInPaise: plan.priceInPaise,
      currency: 'INR',
      isRenewal,
      razorpayOrderId: order.id,
      status: 'created',
    });

    return res.status(201).json({
      success: true,
      data: {
        paymentId: String(payment._id),
        orderId: order.id,
        amountInPaise: payment.amountInPaise,
        currency: payment.currency,
        isRenewal,
        keyId: env.razorpayKeyId,
        plan: {
          id: String(plan._id),
          name: plan.name,
          slug: plan.slug,
          durationLabel: plan.durationLabel,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    if (!env.razorpayKeySecret) {
      return next(
        new AppError(
          'Razorpay test credentials are not configured on the server.',
          503,
          'PAYMENT_GATEWAY_NOT_CONFIGURED'
        )
      );
    }
    assertTestModeKey(env.razorpayKeyId);

    const { razorpayOrderId, razorpayPaymentId, razorpaySignature } =
      validateVerifyPaymentInput(req.body);

    const payment = await Payment.findOne({ razorpayOrderId });
    if (!payment) {
      return next(new AppError('Payment order not found.', 404, 'ORDER_NOT_FOUND'));
    }

    if (String(payment.userId) !== String(req.user._id)) {
      return next(
        new AppError('You do not have permission to verify this payment.', 403, 'FORBIDDEN')
      );
    }

    if (payment.status === 'paid' && payment.membershipId) {
      const existingMembership = await Membership.findById(payment.membershipId);
      return res.status(200).json({
        success: true,
        message: 'Payment already verified.',
        data: {
          payment: serializePayment(payment),
          membership: existingMembership,
        },
      });
    }

    const isSignatureValid = razorpayService.verifyCheckoutSignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isSignatureValid) {
      payment.status = 'failed';
      payment.failureReason = 'Invalid payment signature.';
      await payment.save();

      return next(
        new AppError(
          'Payment signature verification failed. Membership was not activated.',
          400,
          'PAYMENT_VERIFICATION_FAILED'
        )
      );
    }

    const conflictingPayment = await Payment.findOne({
      razorpayPaymentId,
      _id: { $ne: payment._id },
    });
    if (conflictingPayment) {
      return next(
        new AppError(
          'This Razorpay payment ID has already been processed.',
          409,
          'DUPLICATE_PAYMENT_ID'
        )
      );
    }

    const plan = await MembershipPlan.findById(payment.planId);
    if (!plan) {
      return next(new AppError('Associated membership plan not found.', 404, 'PLAN_NOT_FOUND'));
    }

    payment.status = 'paid';
    payment.razorpayPaymentId = razorpayPaymentId;
    payment.razorpaySignature = razorpaySignature;
    payment.verificationMethod = 'checkout_signature';
    payment.verifiedAt = new Date();
    payment.failureReason = undefined;
    await payment.save();

    const { membership } = await activateOrQueueMembershipFromPayment({ payment, plan });

    return res.status(200).json({
      success: true,
      message:
        membership.status === 'queued'
          ? 'Payment verified. Renewal membership queued to start after your current plan expires.'
          : 'Payment verified and membership activated.',
      data: {
        payment: serializePayment(payment),
        membership,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function recordCancelOrFail(req, res, next) {
  try {
    const { razorpayOrderId, outcome, reason } = validateCancelOrFailInput(req.body);
    const payment = await Payment.findOne({ razorpayOrderId });

    if (!payment) {
      return next(new AppError('Payment order not found.', 404, 'ORDER_NOT_FOUND'));
    }

    if (String(payment.userId) !== String(req.user._id)) {
      return next(
        new AppError('You do not have permission to update this payment.', 403, 'FORBIDDEN')
      );
    }

    if (payment.status === 'paid') {
      return next(
        new AppError('Cannot mark a verified paid order as failed or cancelled.', 409, 'PAYMENT_ALREADY_PAID')
      );
    }

    if (payment.status === 'created' || payment.status === 'pending') {
      payment.status = outcome;
      if (reason) {
        payment.failureReason = reason;
      }
      await payment.save();
    }

    return res.status(200).json({
      success: true,
      data: {
        paymentId: String(payment._id),
        status: payment.status,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function handleWebhook(req, res, next) {
  try {
    if (!env.razorpayWebhookSecret) {
      return next(
        new AppError(
          'Razorpay webhook secret is not configured on the server.',
          503,
          'WEBHOOK_SECRET_NOT_CONFIGURED'
        )
      );
    }

    const signature = req.headers['x-razorpay-signature'];
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {}));

    const valid = razorpayService.verifyWebhookSignature({
      rawBody,
      signature: typeof signature === 'string' ? signature : '',
    });

    if (!valid) {
      return next(
        new AppError('Invalid Razorpay webhook signature.', 400, 'INVALID_WEBHOOK_SIGNATURE')
      );
    }

    let payload;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch {
      return next(new AppError('Malformed webhook JSON payload.', 400, 'INVALID_WEBHOOK_PAYLOAD'));
    }

    const eventName = payload?.event || '';
    const paymentEntity = payload?.payload?.payment?.entity || {};
    const orderId = paymentEntity?.order_id;
    const providerPaymentId = paymentEntity?.id;

    if (!orderId) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const payment = await Payment.findOne({ razorpayOrderId: orderId });
    if (!payment) {
      return res.status(200).json({ received: true, ignored: true });
    }

    const headerEventId = req.headers['x-razorpay-event-id'];
    const eventId =
      typeof headerEventId === 'string' && headerEventId.trim()
        ? headerEventId.trim()
        : `${eventName}:${providerPaymentId || orderId}`;

    if (payment.processedWebhookEventIds.includes(eventId)) {
      return res.status(200).json({ received: true, duplicate: true });
    }

    if (eventName === 'payment.captured') {
      if (
        paymentEntity.currency !== payment.currency ||
        paymentEntity.amount !== payment.amountInPaise
      ) {
        if (payment.status !== 'paid') {
          payment.status = 'failed';
          payment.failureReason = 'Webhook payment amount or currency mismatch.';
        }
        payment.processedWebhookEventIds.push(eventId);
        await payment.save();
        return res.status(200).json({ received: true, mismatch: true });
      }

      if (payment.status !== 'paid') {
        payment.status = 'paid';
        payment.razorpayPaymentId = providerPaymentId;
        payment.verificationMethod = 'webhook';
        payment.verifiedAt = new Date();
        payment.failureReason = undefined;
      }

      payment.processedWebhookEventIds.push(eventId);
      await payment.save();

      const plan = await MembershipPlan.findById(payment.planId);
      if (plan) {
        await activateOrQueueMembershipFromPayment({ payment, plan });
      }

      return res.status(200).json({ received: true });
    }

    if (eventName === 'payment.authorized') {
      if (payment.status === 'created') {
        payment.status = 'pending';
      }
      payment.processedWebhookEventIds.push(eventId);
      await payment.save();
      return res.status(200).json({ received: true });
    }

    if (eventName === 'payment.failed') {
      if (payment.status !== 'paid') {
        payment.status = 'failed';
        payment.failureReason =
          paymentEntity.error_description || 'Payment failed at payment gateway.';
      }
      payment.processedWebhookEventIds.push(eventId);
      await payment.save();
      return res.status(200).json({ received: true });
    }

    return res.status(200).json({ received: true, ignored: true });
  } catch (error) {
    return next(error);
  }
}

export async function getPaymentHistory(req, res, next) {
  try {
    const payments = await Payment.find({ userId: req.user._id })
      .populate('planId', 'name slug durationLabel')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        payments: payments.map(serializePayment),
      },
    });
  } catch (error) {
    return next(error);
  }
}
