import CancellationRequest from '../models/CancellationRequest.js';
import Membership from '../models/Membership.js';
import QRVerificationHistory from '../models/QRVerificationHistory.js';
import AppError from '../utils/AppError.js';
import emailService from '../services/email.service.js';
import { syncMemberMembershipStatuses } from '../services/membership.service.js';
import { decodeQrFromImageBuffer, verifyMemberQr } from '../services/qr.service.js';
import {
  validateApproveCancellationInput,
  validateCancellationStatusFilter,
  validateObjectIdParam,
  validateRejectCancellationInput,
} from '../validators/cancellation.validator.js';

async function getPendingNotificationCounts() {
  const [pendingCount, unreadNotificationCount] = await Promise.all([
    CancellationRequest.countDocuments({ status: 'pending' }),
    CancellationRequest.countDocuments({
      status: 'pending',
      staffNotificationStatus: 'unread',
    }),
  ]);
  return { pendingCount, unreadNotificationCount };
}

export async function verifyQrByStaff(req, res, next) {
  try {
    let qrToken =
      typeof req.body?.qrToken === 'string' ? req.body.qrToken.trim() : '';

    if (req.file?.buffer) {
      qrToken = decodeQrFromImageBuffer(req.file.buffer, req.file.mimetype);
    }

    if (!qrToken) {
      return next(
        new AppError(
          'Please upload a QR image (qrImage) or provide a qrToken.',
          400,
          'QR_INPUT_REQUIRED'
        )
      );
    }

    const verification = await verifyMemberQr({
      qrToken,
      staffUserId: req.user._id,
    });

    return res.status(200).json({
      success: true,
      data: verification,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getVerificationHistory(req, res, next) {
  try {
    const rawLimit = Number.parseInt(String(req.query.limit || '20'), 10);
    const limit = Number.isNaN(rawLimit)
      ? 20
      : Math.min(Math.max(rawLimit, 1), 100);

    const records = await QRVerificationHistory.find({})
      .populate('memberId', 'fullName')
      .populate('membershipId', 'planNameSnapshot status')
      .populate('verifiedBy', 'fullName')
      .sort({ scannedAt: -1 })
      .limit(limit);

    const verifications = records.map((rec) => ({
      id: String(rec._id),
      memberId: rec.memberId?._id
        ? String(rec.memberId._id)
        : rec.memberId
        ? String(rec.memberId)
        : null,
      fullName: rec.memberId?.fullName || null,
      planName: rec.membershipId?.planNameSnapshot || null,
      membershipStatus: rec.membershipId?.status || null,
      result: rec.result,
      notes: rec.notes,
      verifiedBy: rec.verifiedBy
        ? {
            id: String(rec.verifiedBy._id || rec.verifiedBy),
            fullName: rec.verifiedBy.fullName || null,
          }
        : null,
      scannedAt: rec.scannedAt,
    }));

    return res.status(200).json({
      success: true,
      data: {
        verifications,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getStaffCancellations(req, res, next) {
  try {
    const statusFilter = validateCancellationStatusFilter(req.query.status);
    const counts = await getPendingNotificationCounts();

    if (statusFilter) {
      const requests = await CancellationRequest.find({ status: statusFilter })
        .populate('userId', 'fullName email')
        .populate('membershipId', 'planNameSnapshot startDate endDate status')
        .populate('reviewedBy', 'fullName')
        .sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        data: {
          ...counts,
          requests,
        },
      });
    }

    const [pendingRequests, processedRequests] = await Promise.all([
      CancellationRequest.find({ status: 'pending' })
        .populate('userId', 'fullName email')
        .populate('membershipId', 'planNameSnapshot startDate endDate status')
        .sort({ createdAt: -1 }),
      CancellationRequest.find({ status: { $in: ['approved', 'rejected', 'withdrawn'] } })
        .populate('userId', 'fullName email')
        .populate('membershipId', 'planNameSnapshot startDate endDate status')
        .populate('reviewedBy', 'fullName')
        .sort({ updatedAt: -1 })
        .limit(20),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...counts,
        pendingRequests,
        processedRequests,
        requests: [...pendingRequests, ...processedRequests],
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function approveCancellationRequest(req, res, next) {
  try {
    const requestId = validateObjectIdParam(req.params.id, 'cancellation request ID');
    const { staffNotes } = validateApproveCancellationInput(req.body);
    const now = new Date();

    const cancellationRequest = await CancellationRequest.findById(requestId).populate(
      'userId',
      'fullName email'
    );

    if (!cancellationRequest) {
      return next(
        new AppError('Cancellation request not found.', 404, 'CANCELLATION_NOT_FOUND')
      );
    }

    if (cancellationRequest.status !== 'pending') {
      return next(
        new AppError(
          'Only pending cancellation requests can be approved.',
          400,
          'CANCELLATION_NOT_PENDING'
        )
      );
    }

    const membership = await Membership.findById(cancellationRequest.membershipId);
    if (!membership) {
      return next(new AppError('Associated membership not found.', 404, 'MEMBERSHIP_NOT_FOUND'));
    }

    await syncMemberMembershipStatuses(membership.userId, now);
    if (membership.status !== 'active' || membership.endDate <= now) {
      return next(
        new AppError(
          'Membership is no longer active and cannot be scheduled for end-of-period cancellation.',
          400,
          'MEMBERSHIP_NOT_ELIGIBLE'
        )
      );
    }

    membership.status = 'cancelled_at_period_end';
    membership.cancelledAt = now;
    await membership.save();

    cancellationRequest.status = 'approved';
    cancellationRequest.effectiveEndDate = membership.endDate;
    cancellationRequest.reviewedBy = req.user._id;
    cancellationRequest.reviewedAt = now;
    cancellationRequest.staffNotificationStatus = 'resolved';
    if (staffNotes) {
      cancellationRequest.staffNotes = staffNotes;
    }
    await cancellationRequest.save();

    const memberUser = cancellationRequest.userId;
    if (memberUser?.email) {
      await emailService.sendCancellationApprovedEmail({
        to: memberUser.email,
        fullName: memberUser.fullName,
        planName: membership.planNameSnapshot,
        effectiveEndDate: membership.endDate,
      });
    }

    const counts = await getPendingNotificationCounts();

    return res.status(200).json({
      success: true,
      message:
        'Cancellation approved. Membership remains active until the end of the current paid period.',
      data: {
        cancellationRequest,
        membershipStatus: membership.status,
        effectiveEndDate: membership.endDate,
        ...counts,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function rejectCancellationRequest(req, res, next) {
  try {
    const requestId = validateObjectIdParam(req.params.id, 'cancellation request ID');
    const { rejectionReason } = validateRejectCancellationInput(req.body);
    const now = new Date();

    const cancellationRequest = await CancellationRequest.findById(requestId)
      .populate('userId', 'fullName email')
      .populate('membershipId', 'planNameSnapshot status');

    if (!cancellationRequest) {
      return next(
        new AppError('Cancellation request not found.', 404, 'CANCELLATION_NOT_FOUND')
      );
    }

    if (cancellationRequest.status !== 'pending') {
      return next(
        new AppError(
          'Only pending cancellation requests can be rejected.',
          400,
          'CANCELLATION_NOT_PENDING'
        )
      );
    }

    cancellationRequest.status = 'rejected';
    cancellationRequest.rejectionReason = rejectionReason;
    cancellationRequest.staffNotes = rejectionReason;
    cancellationRequest.reviewedBy = req.user._id;
    cancellationRequest.reviewedAt = now;
    cancellationRequest.staffNotificationStatus = 'resolved';
    await cancellationRequest.save();

    const memberUser = cancellationRequest.userId;
    const planName =
      cancellationRequest.membershipId?.planNameSnapshot || 'Gym Membership';

    if (memberUser?.email) {
      await emailService.sendCancellationRejectedEmail({
        to: memberUser.email,
        fullName: memberUser.fullName,
        planName,
        rejectionReason,
      });
    }

    const counts = await getPendingNotificationCounts();

    return res.status(200).json({
      success: true,
      message: 'Cancellation request rejected.',
      data: {
        cancellationRequest,
        ...counts,
      },
    });
  } catch (error) {
    return next(error);
  }
}
