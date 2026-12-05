import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: MembershipPlan } = await import('../models/MembershipPlan.js');
const { default: Membership } = await import('../models/Membership.js');
const { default: Payment } = await import('../models/Payment.js');
const { default: CancellationRequest } = await import('../models/CancellationRequest.js');
const { addMonths } = await import('../utils/dates.js');
const { signAuthToken } = await import('../utils/tokens.js');
const {
  activateOrQueueMembershipFromPayment,
  syncMemberMembershipStatuses,
} = await import('../services/membership.service.js');

test('addMonths handles 1, 6, 12 month calculations and month-end clamping accurately', () => {
  const jan31 = new Date('2026-01-31T10:00:00.000Z');
  assert.equal(addMonths(jan31, 1).toISOString(), '2026-02-28T10:00:00.000Z');

  const leapJan31 = new Date('2024-01-31T10:00:00.000Z');
  assert.equal(addMonths(leapJan31, 1).toISOString(), '2024-02-29T10:00:00.000Z');

  const mar15 = new Date('2026-03-15T00:00:00.000Z');
  assert.equal(addMonths(mar15, 6).toISOString(), '2026-09-15T00:00:00.000Z');
  assert.equal(addMonths(mar15, 12).toISOString(), '2027-03-15T00:00:00.000Z');
});

test('activateOrQueueMembershipFromPayment activates initial purchase and queues stacked early renewals', async () => {
  const userId = new mongoose.Types.ObjectId();
  const plan1Mo = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Monthly Membership',
    durationMonths: 1,
  };
  const plan6Mo = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Half-Yearly Membership',
    durationMonths: 6,
  };

  const memberships = [];
  const attachSave = (doc) => {
    doc.save = async () => doc;
    return doc;
  };

  const findMock = test.mock.method(Membership, 'find', (query = {}) => {
    let list = memberships.filter((m) => String(m.userId) === String(query.userId));
    if (query.status?.$in) {
      list = list.filter((m) => query.status.$in.includes(m.status));
    }
    return Promise.resolve(list);
  });

  const findOneMock = test.mock.method(Membership, 'findOne', (query = {}) => {
    let result = null;
    if (query.paymentId) {
      result = memberships.find((m) => String(m.paymentId) === String(query.paymentId)) || null;
      return Promise.resolve(result);
    }

    const candidates = memberships
      .filter((m) => {
        const userMatch = String(m.userId) === String(query.userId);
        const statusMatch = !query.status?.$in || query.status.$in.includes(m.status);
        const dateMatch = !query.endDate?.$gt || m.endDate > query.endDate.$gt;
        return userMatch && statusMatch && dateMatch;
      })
      .sort((a, b) => b.endDate - a.endDate);

    const top = candidates[0] || null;
    return {
      sort: async () => top,
      then: (res, rej) => Promise.resolve(top).then(res, rej),
    };
  });

  const createMock = test.mock.method(Membership, 'create', async (data) => {
    const doc = attachSave({
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...data,
    });
    memberships.push(doc);
    return doc;
  });

  try {
    const t0 = new Date('2026-01-10T08:00:00.000Z');
    const payment1 = attachSave({
      _id: new mongoose.Types.ObjectId(),
      userId,
      amountInPaise: 150000,
    });

    const first = await activateOrQueueMembershipFromPayment({
      payment: payment1,
      plan: plan1Mo,
      now: t0,
    });
    assert.equal(first.membership.status, 'active');
    assert.equal(first.membership.startDate.toISOString(), '2026-01-10T08:00:00.000Z');
    assert.equal(first.membership.endDate.toISOString(), '2026-02-10T08:00:00.000Z');
    assert.equal(first.membership.pricePaidInPaise, 150000);

    // Early renewal while active: starts when first expires, uses current purchase price
    const t1 = new Date('2026-01-20T12:00:00.000Z');
    const payment2 = attachSave({
      _id: new mongoose.Types.ObjectId(),
      userId,
      amountInPaise: 750000,
    });

    const second = await activateOrQueueMembershipFromPayment({
      payment: payment2,
      plan: plan6Mo,
      now: t1,
    });
    assert.equal(second.membership.status, 'queued');
    assert.equal(second.membership.startDate.toISOString(), '2026-02-10T08:00:00.000Z');
    assert.equal(second.membership.endDate.toISOString(), '2026-08-10T08:00:00.000Z');
    assert.equal(second.membership.pricePaidInPaise, 750000);

    // Reconcile status after first expires: first -> expired, queued -> active
    const t2 = new Date('2026-02-11T00:00:00.000Z');
    await syncMemberMembershipStatuses(userId, t2);
    assert.equal(first.membership.status, 'expired');
    assert.equal(second.membership.status, 'active');
  } finally {
    findMock.mock.restore();
    findOneMock.mock.restore();
    createMock.mock.restore();
  }
});

test('Plans API and Member Dashboard / My Membership endpoints enforce access and return expected shapes', async () => {
  const memberUser = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Active Member',
    email: 'member@example.com',
    role: 'member',
    isEmailVerified: true,
    isActive: true,
  };
  const planDoc = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Monthly Membership',
    slug: 'monthly',
    durationMonths: 1,
    durationLabel: '1 Month',
    currency: 'INR',
    priceInPaise: 0,
    isActive: true,
    displayOrder: 1,
  };
  const expiredMembership = {
    _id: new mongoose.Types.ObjectId(),
    userId: memberUser._id,
    planId: planDoc._id,
    paymentId: new mongoose.Types.ObjectId(),
    planNameSnapshot: 'Monthly Membership',
    durationMonthsSnapshot: 1,
    pricePaidInPaise: 100000,
    startDate: new Date('2025-01-01T00:00:00Z'),
    endDate: new Date('2025-02-01T00:00:00Z'),
    status: 'expired',
    qrToken: 'ff_qr_should_not_leak_when_expired',
    createdAt: new Date('2025-01-01T00:00:00Z'),
  };

  const userFindByIdMock = test.mock.method(User, 'findById', async () => memberUser);
  const planFindMock = test.mock.method(MembershipPlan, 'find', () => ({
    sort: async () => [planDoc],
  }));
  const planFindOneMock = test.mock.method(MembershipPlan, 'findOne', async ({ slug }) =>
    slug === 'monthly' ? planDoc : null
  );
  const memFindMock = test.mock.method(Membership, 'find', (query = {}) => {
    const list = query.status?.$in ? [] : [expiredMembership];
    return {
      sort: async () => list,
      then: (res, rej) => Promise.resolve(list).then(res, rej),
    };
  });
  const payFindMock = test.mock.method(Payment, 'find', () => ({
    populate: () => ({
      sort: () => ({
        limit: async () => [],
      }),
    }),
  }));
  const cancelFindOneMock = test.mock.method(CancellationRequest, 'findOne', () => ({
    sort: async () => null,
  }));

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const token = signAuthToken(memberUser, false);

  try {
    const plansRes = await fetch(`${baseUrl}/plans`);
    assert.equal(plansRes.status, 200);
    const plansBody = await plansRes.json();
    assert.equal(plansBody.data.plans.length, 1);

    const slugRes = await fetch(`${baseUrl}/plans/monthly`);
    assert.equal(slugRes.status, 200);

    const missingSlugRes = await fetch(`${baseUrl}/plans/nonexistent`);
    assert.equal(missingSlugRes.status, 404);

    const myMemRes = await fetch(`${baseUrl}/memberships/my-membership`, {
      headers: { Cookie: `fitforge_token=${token}` },
    });
    assert.equal(myMemRes.status, 200);
    const myMemBody = await myMemRes.json();
    assert.equal(myMemBody.data.currentMembership.status, 'expired');
    assert.equal(myMemBody.data.currentMembership.qrToken, null);
  } finally {
    server.close();
    userFindByIdMock.mock.restore();
    planFindMock.mock.restore();
    planFindOneMock.mock.restore();
    memFindMock.mock.restore();
    payFindMock.mock.restore();
    cancelFindOneMock.mock.restore();
  }
});
