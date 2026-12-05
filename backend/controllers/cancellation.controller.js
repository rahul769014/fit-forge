import Membership from '../models/Membership.js';
import CancellationRequest from '../models/CancellationRequest.js';
import AppError from '../utils/AppError.js';
import emailService from '../services/email.service.js';
import { syncMemberMembershipStatuses } from '../services/membership.service.js';
import {
  validateCreateCancellationInput,
  validateObjectIdParam,
} from '../validators/cancellation.validator.js';

export async function createCancellationRequest(req, res, next) {
  try {
    const { membershipId, reason } = validateCreateCancellationInput(req.body);
    const now = new Date();

    await syncMemberMembershipStatuses(req.user._id, now);

    let membership;
    if (membershipId) {
      membership = await Membership.findById(membershipId);
      if (!membership) {
        return next(new AppError('Membership not found.', 404, 'MEMBERSHIP_NOT_FOUND'));
      }
      if (String(membership.userId) !== String(req.user._id)) {
        return next(
          new AppError(
            'You do not have permission to request cancellation for this membership.',
            403,
            'FORBIDDEN'
          )
        );
      }
    } else {
      membership = await Membership.findOne({
        userId: req.user._id,
        status: 'active',
        endDate: { $gt: now },
      }).sort({ endDate: -1 });

      if (!membership) {
        return next(
          new AppError(
            'Only an active membership is eligible for a cancellation request.',
            400,
            'MEMBERSHIP_NOT_ELIGIBLE'
          )
        );
      }
    }

    if (membership.status !== 'active' || membership.endDate <= now) {
      return next(
        new AppError(
          'Only an active membership can submit a cancellation request.',
          400,
          'MEMBERSHIP_NOT_ELIGIBLE'
        )
      );
    }

    const existingPending = await CancellationRequest.findOne({
      membershipId: membership._id,
      status: 'pending',
    });

    if (existingPending) {
      return next(
        new AppError(
          'A pending cancellation request already exists for this membership.',
          409,
          'PENDING_CANCELLATION_EXISTS'
        )
      );
    }

    const cancellationRequest = await CancellationRequest.create({
      membershipId: membership._id,
      userId: req.user._id,
      reason,
      status: 'pending',
      staffNotificationStatus: 'unread',
    });

    await emailService.sendCancellationSubmittedEmail({
      to: req.user.email,
      fullName: req.user.fullName,
      planName: membership.planNameSnapshot,
    });

    await emailService.sendStaffCancellationAlertEmail({
      memberName: req.user.fullName,
      memberEmail: req.user.email,
      planName: membership.planNameSnapshot,
      endDate: membership.endDate,
      reason,
    });

    return res.status(201).json({
      success: true,
      message: 'Cancellation request submitted for staff review.',
      data: {
        cancellationRequest,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMyCancellationRequests(req, res, next) {
  try {
    const requests = await CancellationRequest.find({ userId: req.user._id })
      .populate('membershipId', 'planNameSnapshot durationMonthsSnapshot startDate endDate status')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        requests,
      },
    });
  } catch (error) {
    return next(error);
  }
}

export async function withdrawCancellationRequest(req, res, next) {
  try {
    const requestId = validateObjectIdParam(req.params.id, 'cancellation request ID');
    const cancellationRequest = await CancellationRequest.findById(requestId);

    if (!cancellationRequest) {
      return next(
        new AppError('Cancellation request not found.', 404, 'CANCELLATION_NOT_FOUND')
      );
    }

    if (String(cancellationRequest.userId) !== String(req.user._id)) {
      return next(
        new AppError(
          'You do not have permission to withdraw this cancellation request.',
          403,
          'FORBIDDEN'
        )
      );
    }

    if (cancellationRequest.status !== 'pending') {
      return next(
        new AppError(
          'Only pending cancellation requests can be withdrawn.',
          400,
          'CANCELLATION_NOT_PENDING'
        )
      );
    }

    cancellationRequest.status = 'withdrawn';
    cancellationRequest.staffNotificationStatus = 'resolved';
    await cancellationRequest.save();

    return res.status(200).json({
      success: true,
      message: 'Cancellation request withdrawn.',
      data: {
        cancellationRequest,
      },
    });
  } catch (error) {
    return next(error);
  }
}
