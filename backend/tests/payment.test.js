import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.RAZORPAY_KEY_ID = 'rzp_test_1234567890';
process.env.RAZORPAY_KEY_SECRET = 'test_secret_key_for_hmac';
process.env.RAZORPAY_WEBHOOK_SECRET = 'test_webhook_secret_for_hmac';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: MembershipPlan } = await import('../models/MembershipPlan.js');
const { default: Membership } = await import('../models/Membership.js');
const { default: Payment } = await import('../models/Payment.js');
const { default: razorpayService } = await import('../services/razorpay.service.js');
const { assertTestModeKey } = await import('../config/razorpay.js');
const { signAuthToken } = await import('../utils/tokens.js');

function signCheckout(orderId, paymentId, secret = process.env.RAZORPAY_KEY_SECRET) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}

function signWebhook(rawJsonString, secret = process.env.RAZORPAY_WEBHOOK_SECRET) {
  return crypto.createHmac('sha256', secret).update(rawJsonString).digest('hex');
}

test('assertTestModeKey blocks live Razorpay keys', () => {
  assert.doesNotThrow(() => assertTestModeKey('rzp_test_abc123'));
  assert.throws(() => assertTestModeKey('rzp_live_abc123'), /Live Razorpay credentials are blocked/);
});

test('Razorpay payment verification, failure protection, webhook idempotency, ownership, and history', async () => {
  const memberA = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Member A',
    email: 'a@example.com',
    role: 'member',
    isEmailVerified: true,
    isActive: true,
  };
  const memberB = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Member B',
    email: 'b@example.com',
    role: 'member',
    isEmailVerified: true,
    isActive: true,
  };
  const staffUser = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Staff',
    email: 'staff@example.com',
    role: 'staff',
    isEmailVerified: true,
    isActive: true,
  };

  const unpricedPlan = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Monthly Membership',
    slug: 'monthly',
    durationMonths: 1,
    durationLabel: '1 Month',
    currency: 'INR',
    priceInPaise: 0,
    isActive: true,
  };
  const pricedPlan = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Yearly Membership',
    slug: 'yearly',
    durationMonths: 12,
    durationLabel: '1 Year',
    currency: 'INR',
    priceInPaise: 1200000,
    isActive: true,
  };

  const payments = [];
  const memberships = [];
  let orderCounter = 0;

  const attachSave = (doc) => {
    doc.save = async () => doc;
    return doc;
  };

  const userMock = test.mock.method(User, 'findById', async (id) =>
    [memberA, memberB, staffUser].find((u) => String(u._id) === String(id)) || null
  );
  const planFindOneMock = test.mock.method(MembershipPlan, 'findOne', async ({ _id }) => {
    if (String(_id) === String(unpricedPlan._id)) return unpricedPlan;
    if (String(_id) === String(pricedPlan._id)) return pricedPlan;
    return null;
  });
  const planFindByIdMock = test.mock.method(MembershipPlan, 'findById', async (id) => {
    if (String(id) === String(pricedPlan._id)) return pricedPlan;
    if (String(id) === String(unpricedPlan._id)) return unpricedPlan;
    return null;
  });
  const createRzOrderMock = test.mock.method(
    razorpayService,
    'createOrder',
    async ({ amountInPaise, currency }) => {
      orderCounter += 1;
      return {
        id: `order_test_${orderCounter}`,
        amount: amountInPaise,
        currency,
      };
    }
  );

  const payCreateMock = test.mock.method(Payment, 'create', async (data) => {
    const doc = attachSave({
      _id: new mongoose.Types.ObjectId(),
      membershipId: null,
      processedWebhookEventIds: [],
      createdAt: new Date(),
      ...data,
    });
    payments.push(doc);
    return doc;
  });
  const payFindOneMock = test.mock.method(Payment, 'findOne', async (query = {}) => {
    if (query.razorpayOrderId) {
      return payments.find((p) => p.razorpayOrderId === query.razorpayOrderId) || null;
    }
    if (query.razorpayPaymentId && query._id?.$ne) {
      return (
        payments.find(
          (p) =>
            p.razorpayPaymentId === query.razorpayPaymentId &&
            String(p._id) !== String(query._id.$ne)
        ) || null
      );
    }
    return null;
  });
  const payFindMock = test.mock.method(Payment, 'find', (query = {}) => {
    const owned = payments
      .filter((p) => String(p.userId) === String(query.userId))
      .map((p) => ({ ...p, planId: pricedPlan }))
      .sort((a, b) => b.createdAt - a.createdAt);
    return {
      populate: () => ({
        sort: async () => owned,
      }),
    };
  });

  const memFindMock = test.mock.method(Membership, 'find', (query = {}) =>
    Promise.resolve(
      memberships.filter(
        (m) =>
          String(m.userId) === String(query.userId) &&
          (!query.status?.$in || query.status.$in.includes(m.status))
      )
    )
  );
  const memFindByIdMock = test.mock.method(Membership, 'findById', async (id) =>
    memberships.find((m) => String(m._id) === String(id)) || null
  );
  const memFindOneMock = test.mock.method(Membership, 'findOne', (query = {}) => {
    if (query.paymentId) {
      return Promise.resolve(
        memberships.find((m) => String(m.paymentId) === String(query.paymentId)) || null
      );
    }
    const matches = memberships
      .filter(
        (m) =>
          String(m.userId) === String(query.userId) &&
          (!query.status?.$in || query.status.$in.includes(m.status)) &&
          (!query.endDate?.$gt || m.endDate > query.endDate.$gt)
      )
      .sort((a, b) => b.endDate - a.endDate);
    const top = matches[0] || null;
    return {
      sort: async () => top,
      then: (res, rej) => Promise.resolve(top).then(res, rej),
    };
  });
  const memCreateMock = test.mock.method(Membership, 'create', async (data) => {
    const doc = attachSave({
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      ...data,
    });
    memberships.push(doc);
    return doc;
  });

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const tokenA = signAuthToken(memberA, false);
  const tokenB = signAuthToken(memberB, false);
  const staffToken = signAuthToken(staffUser, false);

  try {
    // 1. Unpriced plan rejected before calling Razorpay
    const unpricedRes = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ planId: String(unpricedPlan._id) }),
    });
    assert.equal(unpricedRes.status, 400);

    // 2. Staff user blocked from member payment endpoints
    const staffOrderRes = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${staffToken}`,
      },
      body: JSON.stringify({ planId: String(pricedPlan._id) }),
    });
    assert.equal(staffOrderRes.status, 403);

    // 3. Create order uses server DB price (ignores client price tampering)
    const order1Res = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ planId: String(pricedPlan._id), amountInPaise: 100 }),
    });
    assert.equal(order1Res.status, 201);
    const order1Body = await order1Res.json();
    assert.equal(order1Body.data.amountInPaise, 1200000);
    assert.equal(order1Body.data.currency, 'INR');

    // 4. Member B cannot verify Member A's order
    const crossUserVerify = await fetch(`${baseUrl}/payments/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenB}`,
      },
      body: JSON.stringify({
        razorpay_order_id: order1Body.data.orderId,
        razorpay_payment_id: 'pay_test_1',
        razorpay_signature: signCheckout(order1Body.data.orderId, 'pay_test_1'),
      }),
    });
    assert.equal(crossUserVerify.status, 403);

    // 5. Invalid signature fails payment and does NOT activate membership
    const badSigRes = await fetch(`${baseUrl}/payments/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        razorpay_order_id: order1Body.data.orderId,
        razorpay_payment_id: 'pay_test_bad',
        razorpay_signature: 'invalid_signature_hex',
      }),
    });
    assert.equal(badSigRes.status, 400);
    assert.equal(payments[0].status, 'failed');
    assert.equal(memberships.length, 0);

    // 6. Create second order and verify with valid signature -> activates membership
    const order2Res = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ planId: String(pricedPlan._id) }),
    });
    const order2Body = await order2Res.json();
    const validSig = signCheckout(order2Body.data.orderId, 'pay_test_valid_2');

    const verifyOkRes = await fetch(`${baseUrl}/payments/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        razorpay_order_id: order2Body.data.orderId,
        razorpay_payment_id: 'pay_test_valid_2',
        razorpay_signature: validSig,
      }),
    });
    assert.equal(verifyOkRes.status, 200);
    assert.equal(memberships.length, 1);
    assert.equal(memberships[0].status, 'active');

    // 7. Duplicate verify call does not create duplicate membership
    const dupVerifyRes = await fetch(`${baseUrl}/payments/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        razorpay_order_id: order2Body.data.orderId,
        razorpay_payment_id: 'pay_test_valid_2',
        razorpay_signature: validSig,
      }),
    });
    assert.equal(dupVerifyRes.status, 200);
    assert.equal(memberships.length, 1);

    // 8. Webhook signature check + pending (payment.authorized) + captured + duplicate event idempotency
    const order3Res = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ planId: String(pricedPlan._id) }),
    });
    const order3Body = await order3Res.json();
    assert.equal(order3Body.data.isRenewal, true);

    const badWebhookRes = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': 'tampered_sig',
      },
      body: JSON.stringify({ event: 'payment.captured' }),
    });
    assert.equal(badWebhookRes.status, 400);

    // Pending authorization must NOT activate membership
    const authPayload = JSON.stringify({
      event: 'payment.authorized',
      payload: {
        payment: {
          entity: {
            id: 'pay_test_3',
            order_id: order3Body.data.orderId,
            amount: 1200000,
            currency: 'INR',
          },
        },
      },
    });
    const authHookRes = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': signWebhook(authPayload),
        'x-razorpay-event-id': 'evt_auth_3',
      },
      body: authPayload,
    });
    assert.equal(authHookRes.status, 200);
    assert.equal(payments[2].status, 'pending');
    assert.equal(memberships.length, 1);

    // Captured webhook queues early renewal
    const capPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_test_3',
            order_id: order3Body.data.orderId,
            amount: 1200000,
            currency: 'INR',
          },
        },
      },
    });
    const capHookRes = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': signWebhook(capPayload),
        'x-razorpay-event-id': 'evt_cap_3',
      },
      body: capPayload,
    });
    assert.equal(capHookRes.status, 200);
    assert.equal(payments[2].status, 'paid');
    assert.equal(memberships.length, 2);
    assert.equal(memberships[1].status, 'queued');

    // Duplicate webhook event does NOT create a 3rd membership
    const dupHookRes = await fetch(`${baseUrl}/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-razorpay-signature': signWebhook(capPayload),
        'x-razorpay-event-id': 'evt_cap_3',
      },
      body: capPayload,
    });
    assert.equal(dupHookRes.status, 200);
    const dupHookBody = await dupHookRes.json();
    assert.equal(dupHookBody.duplicate, true);
    assert.equal(memberships.length, 2);

    // 10. Cancel-or-fail records cancelled without activating membership, and cannot downgrade paid order
    const order4Res = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ planId: String(pricedPlan._id) }),
    });
    const order4Body = await order4Res.json();

    const cancelOrderRes = await fetch(`${baseUrl}/payments/cancel-or-fail`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        razorpayOrderId: order4Body.data.orderId,
        outcome: 'cancelled',
        reason: 'User dismissed checkout modal',
      }),
    });
    assert.equal(cancelOrderRes.status, 200);
    assert.equal(payments[3].status, 'cancelled');
    assert.equal(memberships.length, 2);

    const downgradePaidRes = await fetch(`${baseUrl}/payments/cancel-or-fail`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        razorpayOrderId: order2Body.data.orderId,
        outcome: 'failed',
      }),
    });
    assert.equal(downgradePaidRes.status, 409);

    // 9. Payment history returns only Member A's records
    const histARes = await fetch(`${baseUrl}/payments/history`, {
      headers: { Cookie: `fitforge_token=${tokenA}` },
    });
    assert.equal(histARes.status, 200);
    const histABody = await histARes.json();
    assert.equal(histABody.data.payments.length, 4);

    const histBRes = await fetch(`${baseUrl}/payments/history`, {
      headers: { Cookie: `fitforge_token=${tokenB}` },
    });
    assert.equal(histBRes.status, 200);
    const histBBody = await histBRes.json();
    assert.equal(histBBody.data.payments.length, 0);
  } finally {
    server.close();
    userMock.mock.restore();
    planFindOneMock.mock.restore();
    planFindByIdMock.mock.restore();
    createRzOrderMock.mock.restore();
    payCreateMock.mock.restore();
    payFindOneMock.mock.restore();
    payFindMock.mock.restore();
    memFindMock.mock.restore();
    memFindByIdMock.mock.restore();
    memFindOneMock.mock.restore();
    memCreateMock.mock.restore();
  }
});
