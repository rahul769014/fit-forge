import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import MembershipPlan from '../models/MembershipPlan.js';

function parsePaise(envVarName, fallbackPaise) {
  const raw = process.env[envVarName];
  if (!raw || !raw.trim()) return fallbackPaise;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallbackPaise;
}

const DEFAULT_PLANS = [
  {
    name: 'Monthly Membership',
    slug: 'monthly',
    durationMonths: 1,
    durationLabel: '1 Month',
    currency: 'INR',
    priceInPaise: parsePaise('PLAN_MONTHLY_PRICE_PAISE', 150000),
    description:
      '30-day access to the Olympic strength floor, conditioning turf deck, and recovery suite.',
    inclusions: [
      'Full 30-day strength, turf & recovery access',
      'Digital member QR card & portal dashboard',
      'One-time INR payment — manual renewal (no auto-debit)',
    ],
    isRecommended: false,
    isActive: true,
    displayOrder: 1,
  },
  {
    name: 'Half-Yearly Membership',
    slug: 'half-yearly',
    durationMonths: 6,
    durationLabel: '6 Months',
    currency: 'INR',
    priceInPaise: parsePaise('PLAN_HALF_YEARLY_PRICE_PAISE', 750000),
    description:
      '180-day training commitment built for structured strength cycles with one-time payment and queued early manual renewal.',
    inclusions: [
      'Full 180-day access across all training zones',
      'Digital QR pass with 24-hour regeneration control',
      'Early manual renewal takes effect after current expiry',
    ],
    isRecommended: false,
    isActive: true,
    displayOrder: 2,
  },
  {
    name: 'Yearly Membership',
    slug: 'yearly',
    durationMonths: 12,
    durationLabel: '1 Year',
    currency: 'INR',
    priceInPaise: parsePaise('PLAN_YEARLY_PRICE_PAISE', 1200000),
    description:
      '365-day year-round membership offering the best annual rate, manual renewal, and full portal self-service.',
    inclusions: [
      'Full 365-day continuous gym & recovery access',
      'Instant Razorpay-verified QR pass activation',
      'Complete payment receipts & manual renewal controls',
    ],
    isRecommended: true,
    isActive: true,
    displayOrder: 3,
  },
];

async function run() {
  if (!env.mongodbUri) {
    console.error('MONGODB_URI must be configured in backend/.env before seeding plans.');
    process.exit(1);
  }

  await connectDatabase(env.mongodbUri);

  for (const planData of DEFAULT_PLANS) {
    const plan = await MembershipPlan.findOneAndUpdate(
      { slug: planData.slug },
      { $set: planData },
      { upsert: true, new: true, runValidators: true }
    );
    console.log(
      `Seeded plan: ${plan.slug} | ${plan.durationLabel} | INR ₹${(plan.priceInPaise / 100).toLocaleString('en-IN')}`
    );
  }

  console.log('Membership plans ensured (1-month, 6-month, 1-year in INR).');
  await disconnectDatabase();
}

run().catch(async (error) => {
  console.error('Failed to seed membership plans:', error.message);
  await disconnectDatabase();
  process.exit(1);
});
