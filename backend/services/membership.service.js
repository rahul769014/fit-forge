import Membership from '../models/Membership.js';
import { addMonths } from '../utils/dates.js';
import { generateRandomToken } from '../utils/tokens.js';

export async function syncMemberMembershipStatuses(userId, now = new Date()) {
  const openMemberships = await Membership.find({
    userId,
    status: { $in: ['active', 'cancelled_at_period_end', 'queued'] },
  });

  const updates = [];
  for (const membership of openMemberships) {
    if (
      (membership.status === 'active' ||
        membership.status === 'cancelled_at_period_end') &&
      membership.endDate <= now
    ) {
      membership.status = 'expired';
      updates.push(membership.save());
    } else if (membership.status === 'queued') {
      if (membership.endDate <= now) {
        membership.status = 'expired';
        updates.push(membership.save());
      } else if (membership.startDate <= now) {
        membership.status = 'active';
        updates.push(membership.save());
      }
    }
  }

  if (updates.length > 0) {
    await Promise.all(updates);
  }

  return openMemberships;
}

export async function hasActiveOrQueuedMembership(userId, now = new Date()) {
  await syncMemberMembershipStatuses(userId, now);
  const existing = await Membership.findOne({
    userId,
    status: { $in: ['active', 'cancelled_at_period_end', 'queued'] },
    endDate: { $gt: now },
  }).sort({ endDate: -1 });

  return existing;
}

export async function activateOrQueueMembershipFromPayment({
  payment,
  plan,
  now = new Date(),
}) {
  if (payment.membershipId) {
    const existingByPaymentRef = await Membership.findById(payment.membershipId);
    if (existingByPaymentRef) {
      return { membership: existingByPaymentRef, alreadyExisted: true };
    }
  }

  const existingForPayment = await Membership.findOne({ paymentId: payment._id });
  if (existingForPayment) {
    payment.membershipId = existingForPayment._id;
    await payment.save();
    return { membership: existingForPayment, alreadyExisted: true };
  }

  const latestCurrent = await hasActiveOrQueuedMembership(payment.userId, now);

  const isEarlyRenewal = Boolean(latestCurrent);
  const startDate = isEarlyRenewal ? new Date(latestCurrent.endDate) : new Date(now);
  const endDate = addMonths(startDate, plan.durationMonths);
  const status = isEarlyRenewal ? 'queued' : 'active';

  const membership = await Membership.create({
    userId: payment.userId,
    planId: plan._id,
    paymentId: payment._id,
    planNameSnapshot: plan.name,
    durationMonthsSnapshot: plan.durationMonths,
    pricePaidInPaise: payment.amountInPaise,
    startDate,
    endDate,
    status,
    qrToken: `ff_qr_${generateRandomToken(24)}`,
  });

  payment.membershipId = membership._id;
  await payment.save();

  return { membership, alreadyExisted: false };
}
