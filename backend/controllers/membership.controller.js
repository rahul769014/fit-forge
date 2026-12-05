import Membership from '../models/Membership.js';
import Payment from '../models/Payment.js';
import CancellationRequest from '../models/CancellationRequest.js';
import { syncMemberMembershipStatuses } from '../services/membership.service.js';
import { generateQrDataUrl, regenerateMemberQr } from '../services/qr.service.js';
import { validateObjectIdParam } from '../validators/cancellation.validator.js';

function serializeMembership(membership) {
  if (!membership) return null;
  const isCurrentlyValid =
    membership.status === 'active' || membership.status === 'cancelled_at_period_end';

  return {
    id: String(membership._id),
    planId: String(membership.planId),
    paymentId: String(membership.paymentId),
    planName: membership.planNameSnapshot,
    durationMonths: membership.durationMonthsSnapshot,
    pricePaidInPaise: membership.pricePaidInPaise,
    startDate: membership.startDate,
    endDate: membership.endDate,
    status: membership.status,
    qrToken: isCurrentlyValid ? membership.qrToken : null,
    qrLastRegeneratedAt: isCurrentlyValid ? membership.qrLastRegeneratedAt || null : null,
    cancelledAt: membership.cancelledAt || null,
    createdAt: membership.createdAt,
  };
}

async function getMemberMembershipState(userId) {
  await syncMemberMembershipStatuses(userId);

  const memberships = await Membership.find({ userId }).sort({ endDate: -1 });

  const currentValid =
    memberships.find(
      (m) => m.status === 'active' || m.status === 'cancelled_at_period_end'
    ) || null;
  const latestExpired =
    memberships.find((m) => m.status === 'expired') || null;
  const currentMembership = currentValid || latestExpired;

  const queuedMemberships = memberships
    .filter((m) => m.status === 'queued')
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
  const queuedMembership = queuedMemberships[0] || null;

  const previousMemberships = memberships.filter(
    (m) =>
      m.status === 'expired' &&
      (!currentMembership || String(m._id) !== String(currentMembership._id))
  );

  let cancellationRequest = null;
  if (currentValid) {
    cancellationRequest = await CancellationRequest.findOne({
      membershipId: currentValid._id,
      userId,
    }).sort({ createdAt: -1 });
  }

  const serializedCurrent = serializeMembership(currentMembership);
  if (serializedCurrent?.qrToken) {
    serializedCurrent.qrDataUrl = await generateQrDataUrl(serializedCurrent.qrToken);
  }

  return {
    currentMembership: serializedCurrent,
    queuedMembership: serializeMembership(queuedMembership),
    queuedCount: queuedMemberships.length,
    cancellationRequest,
    previousMemberships: previousMemberships.map(serializeMembership),
  };
}

export async function getDashboard(req, res, next) {
  try {
    const state = await getMemberMembershipState(req.user._id);
    const recentPayments = await Payment.find({ userId: req.user._id })
      .populate('planId', 'name slug durationLabel')
      .sort({ createdAt: -1 })
      .limit(5);

    return res.status(200).json({
      success: true,
      data: {
        currentMembership: state.currentMembership,
        queuedMembership: state.queuedMembership,
        cancellationRequest: state.cancellationRequest,
        recentPayments,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMyMembership(req, res, next) {
  try {
    const state = await getMemberMembershipState(req.user._id);

    return res.status(200).json({
      success: true,
      data: {
        currentMembership: state.currentMembership,
        queuedMembership: state.queuedMembership,
        cancellationRequest: state.cancellationRequest,
        previousMemberships: state.previousMemberships,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function regenerateQr(req, res, next) {
  try {
    const membershipId = req.body?.membershipId
      ? validateObjectIdParam(String(req.body.membershipId).trim(), 'membershipId')
      : undefined;

    const result = await regenerateMemberQr({
      user: req.user,
      membershipId,
    });

    return res.status(200).json({
      success: true,
      message:
        'Digital membership QR regenerated. Your previous QR code is now invalid.',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
