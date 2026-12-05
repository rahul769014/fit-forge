import mongoose from 'mongoose';

const cancellationRequestSchema = new mongoose.Schema(
  {
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Membership',
      required: [true, 'Membership reference is required'],
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [500, 'Cancellation reason cannot exceed 500 characters'],
      default: '',
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ['pending', 'approved', 'rejected', 'withdrawn'],
        message: 'Invalid cancellation request status',
      },
      default: 'pending',
    },
    effectiveEndDate: {
      type: Date,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
    },
    staffNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Staff notes cannot exceed 500 characters'],
    },
    staffNotificationStatus: {
      type: String,
      required: true,
      enum: {
        values: ['unread', 'resolved'],
        message: 'Invalid staff notification status',
      },
      default: 'unread',
    },
  },
  {
    timestamps: true,
  }
);

cancellationRequestSchema.index(
  { membershipId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'pending' },
  }
);
cancellationRequestSchema.index({ userId: 1, createdAt: -1 });
cancellationRequestSchema.index({ status: 1, staffNotificationStatus: 1, createdAt: -1 });

const CancellationRequest =
  mongoose.models.CancellationRequest ||
  mongoose.model('CancellationRequest', cancellationRequestSchema);

export default CancellationRequest;
