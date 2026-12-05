import mongoose from 'mongoose';

const qrVerificationHistorySchema = new mongoose.Schema({
  membershipId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Membership',
    default: null,
  },
  memberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Verifying staff user reference is required'],
  },
  scannedTokenHash: {
    type: String,
    required: [true, 'Scanned token hash is required'],
  },
  result: {
    type: String,
    required: true,
    enum: {
      values: ['valid', 'expired', 'invalid', 'not_found'],
      message: 'Invalid QR verification result',
    },
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [300, 'Notes cannot exceed 300 characters'],
    default: '',
  },
  scannedAt: {
    type: Date,
    required: true,
    default: Date.now,
  },
});

const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;

qrVerificationHistorySchema.index(
  { scannedAt: 1 },
  { expireAfterSeconds: NINETY_DAYS_SECONDS }
);
qrVerificationHistorySchema.index({ memberId: 1, scannedAt: -1 });
qrVerificationHistorySchema.index({ verifiedBy: 1, scannedAt: -1 });

const QRVerificationHistory =
  mongoose.models.QRVerificationHistory ||
  mongoose.model('QRVerificationHistory', qrVerificationHistorySchema);

export default QRVerificationHistory;
