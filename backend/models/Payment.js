import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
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
    membershipId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Membership',
      default: null,
    },
    amountInPaise: {
      type: Number,
      required: [true, 'Amount in paise is required'],
      min: [1, 'Payment amount must be greater than zero'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount in paise must be an integer',
      },
    },
    currency: {
      type: String,
      required: true,
      enum: {
        values: ['INR'],
        message: 'Currency must be INR',
      },
      default: 'INR',
    },
    isRenewal: {
      type: Boolean,
      required: true,
      default: false,
    },
    razorpayOrderId: {
      type: String,
      required: [true, 'Razorpay order ID is required'],
      unique: true,
      trim: true,
    },
    razorpayPaymentId: {
      type: String,
      trim: true,
    },
    razorpaySignature: {
      type: String,
      select: false,
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ['created', 'pending', 'paid', 'failed', 'cancelled', 'refunded'],
        message: 'Invalid payment status',
      },
      default: 'created',
    },
    verificationMethod: {
      type: String,
      enum: {
        values: ['checkout_signature', 'webhook'],
        message: 'Invalid verification method',
      },
    },
    verifiedAt: {
      type: Date,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: [300, 'Failure reason cannot exceed 300 characters'],
    },
    processedWebhookEventIds: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ razorpayPaymentId: 1 }, { unique: true, sparse: true });

const Payment = mongoose.models.Payment || mongoose.model('Payment', paymentSchema);

export default Payment;
