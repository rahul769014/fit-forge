import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import jpeg from 'jpeg-js';
import QRCode from 'qrcode';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import QRVerificationHistory from '../models/QRVerificationHistory.js';
import AppError from '../utils/AppError.js';
import emailService from './email.service.js';
import { syncMemberMembershipStatuses } from './membership.service.js';
import { generateRandomToken, hashToken } from '../utils/tokens.js';

export const QR_REGENERATION_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export function createQrToken() {
  return `ff_qr_${generateRandomToken(24)}`;
}

export async function generateQrDataUrl(qrToken) {
  return QRCode.toDataURL(qrToken, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 256,
  });
}

export function decodeQrFromImageBuffer(buffer, mimetype = '') {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new AppError('Uploaded QR image is empty.', 400, 'EMPTY_QR_IMAGE');
  }

  let decodedImage = null;
  try {
    if (mimetype === 'image/png' || buffer[0] === 0x89) {
      const png = PNG.sync.read(buffer);
      decodedImage = {
        data: new Uint8ClampedArray(png.data),
        width: png.width,
        height: png.height,
      };
    } else {
      const jpg = jpeg.decode(buffer, { useTArray: true });
      decodedImage = {
        data: new Uint8ClampedArray(jpg.data),
        width: jpg.width,
        height: jpg.height,
      };
    }
  } catch {
    throw new AppError(
      'Unable to read the uploaded QR image file. Please upload a valid PNG or JPEG image.',
      400,
      'INVALID_QR_IMAGE'
    );
  }

  const qrResult = jsQR(decodedImage.data, decodedImage.width, decodedImage.height);
  if (!qrResult || !qrResult.data?.trim()) {
    throw new AppError(
      'No readable QR code was found in the uploaded image.',
      400,
      'QR_DECODE_FAILED'
    );
  }

  return qrResult.data.trim();
}

export async function regenerateMemberQr({ user, membershipId, now = new Date() }) {
  await syncMemberMembershipStatuses(user._id, now);

  let membership;
  if (membershipId) {
    membership = await Membership.findById(membershipId);
    if (!membership) {
      throw new AppError('Membership not found.', 404, 'MEMBERSHIP_NOT_FOUND');
    }
    if (String(membership.userId) !== String(user._id)) {
      throw new AppError(
        'You do not have permission to regenerate this membership QR.',
        403,
        'FORBIDDEN'
      );
    }
  } else {
    membership = await Membership.findOne({
      userId: user._id,
      status: { $in: ['active', 'cancelled_at_period_end'] },
      endDate: { $gt: now },
    }).sort({ endDate: -1 });
  }

  if (
    !membership ||
    !['active', 'cancelled_at_period_end'].includes(membership.status) ||
    membership.endDate <= now
  ) {
    throw new AppError(
      'An active membership is required to regenerate a digital QR code.',
      400,
      'NO_ACTIVE_MEMBERSHIP'
    );
  }

  if (membership.qrLastRegeneratedAt) {
    const elapsedMs = now.getTime() - new Date(membership.qrLastRegeneratedAt).getTime();
    if (elapsedMs < QR_REGENERATION_COOLDOWN_MS) {
      const nextAllowedAt = new Date(
        new Date(membership.qrLastRegeneratedAt).getTime() + QR_REGENERATION_COOLDOWN_MS
      );
      throw new AppError(
        `QR code can only be regenerated once every 24 hours. Try again after ${nextAllowedAt.toISOString()}.`,
        429,
        'QR_REGENERATION_COOLDOWN'
      );
    }
  }

  membership.qrToken = createQrToken();
  membership.qrLastRegeneratedAt = now;
  await membership.save();

  await emailService.sendQrRegeneratedEmail({
    to: user.email,
    fullName: user.fullName,
    regeneratedAt: now,
  });

  const qrDataUrl = await generateQrDataUrl(membership.qrToken);

  return {
    membershipId: String(membership._id),
    qrToken: membership.qrToken,
    qrDataUrl,
    qrLastRegeneratedAt: membership.qrLastRegeneratedAt,
    nextRegenerationAt: new Date(now.getTime() + QR_REGENERATION_COOLDOWN_MS),
  };
}

export async function verifyMemberQr({ qrToken, staffUserId, now = new Date() }) {
  const tokenHash = hashToken(qrToken);
  const membership = await Membership.findOne({ qrToken });

  if (!membership) {
    await QRVerificationHistory.create({
      membershipId: null,
      memberId: null,
      verifiedBy: staffUserId,
      scannedTokenHash: tokenHash,
      result: 'not_found',
      notes: 'QR code does not match any membership (invalid or regenerated).',
      scannedAt: now,
    });

    return {
      result: 'not_found',
      message: 'QR code is invalid or no longer active.',
      fullName: null,
      memberId: null,
      planName: null,
      membershipStatus: null,
      scannedAt: now,
    };
  }

  await syncMemberMembershipStatuses(membership.userId, now);
  const latestMembership = (await Membership.findById(membership._id)) || membership;
  const memberUser = await User.findById(latestMembership.userId).select('fullName');

  let result;
  let notes;

  if (
    (latestMembership.status === 'active' ||
      latestMembership.status === 'cancelled_at_period_end') &&
    latestMembership.endDate > now
  ) {
    result = 'valid';
    notes =
      latestMembership.status === 'cancelled_at_period_end'
        ? 'Membership valid until end of paid period.'
        : 'Active membership verified.';
  } else if (latestMembership.status === 'expired' || latestMembership.endDate <= now) {
    result = 'expired';
    notes = 'Membership has expired.';
  } else {
    result = 'invalid';
    notes =
      latestMembership.status === 'pending'
        ? 'Membership payment is pending.'
        : 'Membership is queued and not yet active.';
  }

  await QRVerificationHistory.create({
    membershipId: latestMembership._id,
    memberId: memberUser ? memberUser._id : latestMembership.userId,
    verifiedBy: staffUserId,
    scannedTokenHash: tokenHash,
    result,
    notes,
    scannedAt: now,
  });

  return {
    result,
    message: notes,
    fullName: memberUser?.fullName || 'Unknown Member',
    memberId: String(memberUser?._id || latestMembership.userId),
    planName: latestMembership.planNameSnapshot,
    membershipStatus: latestMembership.status,
    scannedAt: now,
  };
}
