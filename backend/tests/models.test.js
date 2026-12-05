import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  User,
  MembershipPlan,
  Membership,
  Payment,
  CancellationRequest,
  QRVerificationHistory,
} from '../models/index.js';

const validObjectId = () => new mongoose.Types.ObjectId();

test('User model validates member/staff roles, email format, and hides sensitive fields', () => {
  const validUser = new User({
    fullName: 'Test Member',
    email: 'MEMBER@Example.com',
    passwordHash: 'hashed-password-value',
    role: 'member',
  });
  assert.equal(validUser.validateSync(), undefined);
  assert.equal(validUser.email, 'member@example.com');

  const staffUser = new User({
    fullName: 'Front Desk Staff',
    email: 'staff@example.com',
    passwordHash: 'hashed-password-value',
    role: 'staff',
    isEmailVerified: true,
  });
  assert.equal(staffUser.validateSync(), undefined);

  const invalidRoleUser = new User({
    fullName: 'Admin Attempt',
    email: 'admin@example.com',
    passwordHash: 'hashed-password-value',
    role: 'admin',
  });
  assert.ok(invalidRoleUser.validateSync().errors.role);

  const invalidEmailUser = new User({
    fullName: 'Bad Email',
    email: 'not-an-email',
    passwordHash: 'hashed-password-value',
  });
  assert.ok(invalidEmailUser.validateSync().errors.email);

  assert.equal(User.schema.path('passwordHash').options.select, false);
  assert.equal(User.schema.path('emailVerificationOtpHash').options.select, false);
  assert.equal(User.schema.path('emailVerificationAttempts').options.select, false);
  assert.equal(User.schema.path('emailVerificationLastSentAt').options.select, false);
  assert.equal(User.schema.path('passwordResetTokenHash').options.select, false);
});

test('MembershipPlan enforces INR currency, 1/6/12 durations, and integer paise', () => {
  const plan = new MembershipPlan({
    name: 'Yearly Membership',
    slug: 'yearly',
    durationMonths: 12,
    durationLabel: '1 Year',
    currency: 'INR',
    priceInPaise: 0,
  });
  assert.equal(plan.validateSync(), undefined);

  const badDuration = new MembershipPlan({
    name: 'Quarterly',
    slug: 'monthly',
    durationMonths: 3,
    durationLabel: '1 Month',
    currency: 'USD',
    priceInPaise: 100.5,
  });
  const err = badDuration.validateSync();
  assert.ok(err.errors.durationMonths);
  assert.ok(err.errors.currency);
  assert.ok(err.errors.priceInPaise);
});

test('Membership validates endDate > startDate and allowed statuses', () => {
  const start = new Date('2026-01-01T00:00:00Z');
  const end = new Date('2026-02-01T00:00:00Z');
  const validMembership = new Membership({
    userId: validObjectId(),
    planId: validObjectId(),
    paymentId: validObjectId(),
    planNameSnapshot: 'Monthly Membership',
    durationMonthsSnapshot: 1,
    pricePaidInPaise: 100000,
    startDate: start,
    endDate: end,
    status: 'active',
    qrToken: 'ff_qr_sample_token',
  });
  assert.equal(validMembership.validateSync(), undefined);

  const invalidDateMembership = new Membership({
    userId: validObjectId(),
    planId: validObjectId(),
    paymentId: validObjectId(),
    planNameSnapshot: 'Monthly Membership',
    durationMonthsSnapshot: 1,
    pricePaidInPaise: 100000,
    startDate: end,
    endDate: start,
    status: 'queued',
    qrToken: 'ff_qr_sample_token_2',
  });
  assert.ok(invalidDateMembership.validateSync().errors.endDate);
});

test('Payment validates positive integer INR amount and hides razorpaySignature', () => {
  const payment = new Payment({
    userId: validObjectId(),
    planId: validObjectId(),
    amountInPaise: 50000,
    currency: 'INR',
    razorpayOrderId: 'order_test_123',
    status: 'created',
  });
  assert.equal(payment.validateSync(), undefined);

  const zeroPayment = new Payment({
    userId: validObjectId(),
    planId: validObjectId(),
    amountInPaise: 0,
    razorpayOrderId: 'order_test_zero',
  });
  assert.ok(zeroPayment.validateSync().errors.amountInPaise);
  assert.equal(Payment.schema.path('razorpaySignature').options.select, false);
});

test('CancellationRequest defines unique partial index for max 1 pending request per membership', () => {
  const reqDoc = new CancellationRequest({
    membershipId: validObjectId(),
    userId: validObjectId(),
    reason: 'Relocating',
    status: 'pending',
  });
  assert.equal(reqDoc.validateSync(), undefined);

  const indexes = CancellationRequest.schema.indexes();
  const partialUniqueIndex = indexes.find(
    ([fields, options]) =>
      fields.membershipId === 1 &&
      options.unique === true &&
      options.partialFilterExpression?.status === 'pending'
  );
  assert.ok(partialUniqueIndex);
});

test('QRVerificationHistory validates allowed verification results and 90-day TTL index', () => {
  const validLog = new QRVerificationHistory({
    verifiedBy: validObjectId(),
    scannedTokenHash: 'abc123hash',
    result: 'valid',
  });
  assert.equal(validLog.validateSync(), undefined);

  const invalidLog = new QRVerificationHistory({
    verifiedBy: validObjectId(),
    scannedTokenHash: 'abc123hash',
    result: 'unknown_status',
  });
  assert.ok(invalidLog.validateSync().errors.result);

  const indexes = QRVerificationHistory.schema.indexes();
  const ttlIndex = indexes.find(
    ([fields, options]) =>
      fields.scannedAt === 1 && options.expireAfterSeconds === 90 * 24 * 60 * 60
  );
  assert.ok(ttlIndex);
});
