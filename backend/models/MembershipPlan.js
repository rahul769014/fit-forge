import mongoose from 'mongoose';

const membershipPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
      maxlength: [100, 'Plan name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: [true, 'Plan slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      enum: {
        values: ['monthly', 'half-yearly', 'yearly'],
        message: 'Plan slug must be monthly, half-yearly, or yearly',
      },
    },
    durationMonths: {
      type: Number,
      required: [true, 'Plan duration in months is required'],
      enum: {
        values: [1, 6, 12],
        message: 'Duration must be 1, 6, or 12 months',
      },
    },
    durationLabel: {
      type: String,
      required: [true, 'Duration label is required'],
      trim: true,
      enum: {
        values: ['1 Month', '6 Months', '1 Year'],
        message: 'Duration label must be 1 Month, 6 Months, or 1 Year',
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
    priceInPaise: {
      type: Number,
      required: [true, 'Price in paise is required'],
      min: [0, 'Price cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Price in paise must be an integer',
      },
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    inclusions: {
      type: [String],
      default: [],
    },
    isRecommended: {
      type: Boolean,
      required: true,
      default: false,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },
    displayOrder: {
      type: Number,
      required: true,
      default: 1,
    },
  },
  {
    timestamps: true,
  }
);

membershipPlanSchema.index({ isActive: 1, displayOrder: 1 });

const MembershipPlan =
  mongoose.models.MembershipPlan || mongoose.model('MembershipPlan', membershipPlanSchema);

export default MembershipPlan;
