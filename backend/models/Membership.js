import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MembershipPlan',
      required: [true, 'MembershipPlan reference is required'],
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: [true, 'Payment reference is required'],
      unique: true,
    },
    planNameSnapshot: {
      type: String,
      required: [true, 'Plan name snapshot is required'],
      trim: true,
    },
    durationMonthsSnapshot: {
      type: Number,
      required: [true, 'Duration snapshot is required'],
      enum: {
        values: [1, 6, 12],
        message: 'Duration snapshot must be 1, 6, or 12 months',
      },
    },
    pricePaidInPaise: {
      type: Number,
      required: [true, 'Paid price in paise is required'],
      min: [0, 'Paid price cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Paid price in paise must be an integer',
      },
    },
    startDate: {
      type: Date,
      required: [true, 'Membership start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'Membership end date is required'],
      validate: {
        validator(value) {
          return !this.startDate || value > this.startDate;
        },
        message: 'Membership end date must be after start date',
      },
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ['pending', 'active', 'queued', 'cancelled_at_period_end', 'expired'],
        message: 'Invalid membership status',
      },
      default: 'pending',
    },
    qrToken: {
      type: String,
      required: [true, 'QR verification token is required'],
      unique: true,
      trim: true,
    },
    qrLastRegeneratedAt: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

membershipSchema.index({ userId: 1, status: 1, endDate: -1 });

const Membership =
  mongoose.models.Membership || mongoose.model('Membership', membershipSchema);

export default Membership;
