import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

const ALLOWED_CANCELLATION_STATUSES = new Set([
  'pending',
  'approved',
  'rejected',
  'withdrawn',
]);

export function validateCreateCancellationInput(body = {}) {
  const membershipId =
    typeof body.membershipId === 'string' ? body.membershipId.trim() : '';
  const reason =
    typeof body.reason === 'string' ? body.reason.trim() : '';

  if (membershipId && !mongoose.isValidObjectId(membershipId)) {
    throw new AppError('Invalid membershipId.', 400, 'VALIDATION_ERROR');
  }
  if (reason.length > 500) {
    throw new AppError(
      'Cancellation reason cannot exceed 500 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }

  return { membershipId: membershipId || null, reason };
}

export function validateObjectIdParam(id, label = 'ID') {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`Invalid ${label}.`, 400, 'INVALID_ID');
  }
  return id;
}

export function validateApproveCancellationInput(body = {}) {
  if (body.confirmApproval !== true) {
    throw new AppError(
      'Explicit confirmation (confirmApproval: true) is required to approve cancellation.',
      400,
      'APPROVAL_CONFIRMATION_REQUIRED'
    );
  }
  const staffNotes =
    typeof body.staffNotes === 'string' ? body.staffNotes.trim() : '';
  if (staffNotes.length > 500) {
    throw new AppError('Staff notes cannot exceed 500 characters.', 400, 'VALIDATION_ERROR');
  }

  return { staffNotes };
}

export function validateRejectCancellationInput(body = {}) {
  const rejectionReason =
    typeof body.rejectionReason === 'string' ? body.rejectionReason.trim() : '';

  if (rejectionReason.length < 3) {
    throw new AppError(
      'A rejection reason of at least 3 characters is mandatory.',
      400,
      'REJECTION_REASON_REQUIRED'
    );
  }
  if (rejectionReason.length > 500) {
    throw new AppError(
      'Rejection reason cannot exceed 500 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }

  return { rejectionReason };
}

export function validateCancellationStatusFilter(statusQuery) {
  if (!statusQuery) return null;
  const normalized = String(statusQuery).trim().toLowerCase();
  if (!ALLOWED_CANCELLATION_STATUSES.has(normalized)) {
    throw new AppError(
      'Status filter must be pending, approved, rejected, or withdrawn.',
      400,
      'VALIDATION_ERROR'
    );
  }
  return normalized;
}
