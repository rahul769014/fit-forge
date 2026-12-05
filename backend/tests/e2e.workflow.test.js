import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import QRCode from 'qrcode';

process.env.NODE_ENV = 'test';
process.env.RAZORPAY_KEY_ID = 'rzp_test_e2e_key';
process.env.RAZORPAY_KEY_SECRET = 'e2e_test_secret';
process.env.RAZORPAY_WEBHOOK_SECRET = 'e2e_webhook_secret';
process.env.STAFF_NOTIFICATION_EMAIL = 'staff-alerts@example.com';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: MembershipPlan } = await import('../models/MembershipPlan.js');
const { default: Membership } = await import('../models/Membership.js');
const { default: Payment } = await import('../models/Payment.js');
const { default: CancellationRequest } = await import('../models/CancellationRequest.js');
const { default: QRVerificationHistory } = await import('../models/QRVerificationHistory.js');
const { default: razorpayService } = await import('../services/razorpay.service.js');
const { default: emailService } = await import('../services/email.service.js');

test('CORS allows configured CLIENT_URL origin and rejects unknown origin', async () => {
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    const allowedRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(allowedRes.status, 200);
    assert.equal(
      allowedRes.headers.get('access-control-allow-origin'),
      'http://localhost:5173'
    );
    assert.equal(
      allowedRes.headers.get('access-control-allow-credentials'),
      'true'
    );

    const blockedRes = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil-untrusted-origin.example' },
    });
    assert.equal(blockedRes.status, 500);
    assert.equal(blockedRes.headers.get('access-control-allow-origin'), null);
  } finally {
    server.close();
  }
});

test('Full chained E2E backend workflow: Register -> Verify -> Login -> Purchase -> Early Renewal -> QR Upload & Regenerate -> Cancel -> Staff Reject/Approve', async () => {
  const users = [];
  const plans = [
    {
      _id: new mongoose.Types.ObjectId(),
      name: 'Monthly Membership',
      slug: 'monthly',
      durationMonths: 1,
      durationLabel: '1 Month',
      currency: 'INR',
      priceInPaise: 150000,
      isActive: true,
      displayOrder: 1,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      name: 'Yearly Membership',
      slug: 'yearly',
      durationMonths: 12,
      durationLabel: '1 Year',
      currency: 'INR',
      priceInPaise: 1200000,
      isActive: true,
      displayOrder: 3,
    },
  ];
  const payments = [];
  const memberships = [];
  const cancellations = [];
  const verifications = [];
  const emails = [];
  let orderCounter = 0;

  const attachSave = (doc) => {
    doc.save = async () => doc;
    return doc;
  };

  const makeQuery = (result) => ({
    select: async () => result,
    then: (res, rej) => Promise.resolve(result).then(res, rej),
  });

  const mocks = [
    test.mock.method(User, 'findOne', (q = {}) => {
      let found = null;
      if (q.email) found = users.find((u) => u.email === q.email) || null;
      else if (q.emailVerificationTokenHash) {
        found =
          users.find(
            (u) =>
              u.emailVerificationTokenHash === q.emailVerificationTokenHash &&
              u.emailVerificationExpiresAt > new Date()
          ) || null;
      } else if (q.passwordResetTokenHash) {
        found =
          users.find(
            (u) =>
              u.passwordResetTokenHash === q.passwordResetTokenHash &&
              u.passwordResetExpiresAt > new Date()
          ) || null;
      }
      return makeQuery(found);
    }),
    test.mock.method(User, 'findById', (id) =>
      makeQuery(users.find((u) => String(u._id) === String(id)) || null)
    ),
    test.mock.method(User, 'create', async (data) => {
      const doc = attachSave({
        _id: new mongoose.Types.ObjectId(),
        role: 'member',
        isEmailVerified: false,
        isActive: true,
        createdAt: new Date(),
        ...data,
      });
      users.push(doc);
      return doc;
    }),
    test.mock.method(MembershipPlan, 'find', () => ({ sort: async () => plans })),
    test.mock.method(MembershipPlan, 'findOne', async (q = {}) =>
      plans.find(
        (p) =>
          (!q._id || String(p._id) === String(q._id)) &&
          (!q.slug || p.slug === q.slug) &&
          p.isActive
      ) || null
    ),
    test.mock.method(MembershipPlan, 'findById', async (id) =>
      plans.find((p) => String(p._id) === String(id)) || null
    ),
    test.mock.method(razorpayService, 'createOrder', async ({ amountInPaise, currency }) => {
      orderCounter += 1;
      return { id: `order_e2e_${orderCounter}`, amount: amountInPaise, currency };
    }),
    test.mock.method(Payment, 'create', async (data) => {
      const doc = attachSave({
        _id: new mongoose.Types.ObjectId(),
        membershipId: null,
        processedWebhookEventIds: [],
        createdAt: new Date(),
        ...data,
      });
      payments.push(doc);
      return doc;
    }),
    test.mock.method(Payment, 'findOne', async (q = {}) => {
      if (q.razorpayOrderId) {
        return payments.find((p) => p.razorpayOrderId === q.razorpayOrderId) || null;
      }
      if (q.razorpayPaymentId && q._id?.$ne) {
        return (
          payments.find(
            (p) =>
              p.razorpayPaymentId === q.razorpayPaymentId &&
              String(p._id) !== String(q._id.$ne)
          ) || null
        );
      }
      return null;
    }),
    test.mock.method(Payment, 'find', (q = {}) => {
      const owned = payments
        .filter((p) => String(p.userId) === String(q.userId))
        .map((p) => ({ ...p, planId: plans.find((pl) => String(pl._id) === String(p.planId)) }))
        .sort((a, b) => b.createdAt - a.createdAt);
      return {
        populate: () => ({
          sort: () => ({
            limit: async (n) => owned.slice(0, n),
            then: (res, rej) => Promise.resolve(owned).then(res, rej),
          }),
        }),
      };
    }),
    test.mock.method(Membership, 'find', (q = {}) => {
      const list = memberships
        .filter(
          (m) =>
            String(m.userId) === String(q.userId) &&
            (!q.status?.$in || q.status.$in.includes(m.status))
        )
        .sort((a, b) => b.endDate - a.endDate);
      return {
        sort: async () => list,
        then: (res, rej) => Promise.resolve(list).then(res, rej),
      };
    }),
    test.mock.method(Membership, 'findById', async (id) =>
      memberships.find((m) => String(m._id) === String(id)) || null
    ),
    test.mock.method(Membership, 'findOne', (q = {}) => {
      let found = null;
      if (q.qrToken) {
        found = memberships.find((m) => m.qrToken === q.qrToken) || null;
        return Promise.resolve(found);
      }
      if (q.paymentId) {
        found = memberships.find((m) => String(m.paymentId) === String(q.paymentId)) || null;
        return Promise.resolve(found);
      }
      const list = memberships
        .filter(
          (m) =>
            String(m.userId) === String(q.userId) &&
            (!q.status?.$in || q.status.$in.includes(m.status)) &&
            (!q.status || typeof q.status !== 'string' || m.status === q.status) &&
            (!q.endDate?.$gt || m.endDate > q.endDate.$gt)
        )
        .sort((a, b) => b.endDate - a.endDate);
      found = list[0] || null;
      return {
        sort: async () => found,
        then: (res, rej) => Promise.resolve(found).then(res, rej),
      };
    }),
    test.mock.method(Membership, 'create', async (data) => {
      const doc = attachSave({
        _id: new mongoose.Types.ObjectId(),
        createdAt: new Date(),
        ...data,
      });
      memberships.push(doc);
      return doc;
    }),
    test.mock.method(CancellationRequest, 'findOne', (q = {}) => {
      const matches = cancellations
        .filter(
          (c) =>
            (!q.membershipId || String(c.membershipId) === String(q.membershipId)) &&
            (!q.userId || String(c.userId) === String(q.userId)) &&
            (!q.status || c.status === q.status)
        )
        .sort((a, b) => b.createdAt - a.createdAt);
      const top = matches[0] || null;
      return {
        sort: async () => top,
        then: (res, rej) => Promise.resolve(top).then(res, rej),
      };
    }),
    test.mock.method(CancellationRequest, 'findById', (id) => {
      const raw = cancellations.find((c) => String(c._id) === String(id)) || null;
      const pop = new Set();
      const resolve = () => {
        if (!raw) return null;
        if (pop.size === 0) return raw;
        const doc = { ...raw };
        if (pop.has('userId')) doc.userId = users.find((u) => String(u._id) === String(raw.userId));
        if (pop.has('membershipId')) {
          doc.membershipId = memberships.find((m) => String(m._id) === String(raw.membershipId));
        }
        doc.save = async () => {
          Object.assign(raw, {
            status: doc.status,
            effectiveEndDate: doc.effectiveEndDate,
            reviewedBy: doc.reviewedBy,
            reviewedAt: doc.reviewedAt,
            rejectionReason: doc.rejectionReason,
            staffNotes: doc.staffNotes,
            staffNotificationStatus: doc.staffNotificationStatus,
            updatedAt: new Date(),
          });
          return doc;
        };
        return doc;
      };
      const chain = {
        populate: (f) => {
          pop.add(f);
          return chain;
        },
        then: (res, rej) => Promise.resolve(resolve()).then(res, rej),
      };
      return chain;
    }),
    test.mock.method(CancellationRequest, 'find', (q = {}) => {
      const list = cancellations
        .filter((c) => {
          if (q.userId && String(c.userId) !== String(q.userId)) return false;
          if (typeof q.status === 'string' && c.status !== q.status) return false;
          if (q.status?.$in && !q.status.$in.includes(c.status)) return false;
          return true;
        })
        .map((c) => ({
          ...c,
          userId: users.find((u) => String(u._id) === String(c.userId)),
          membershipId: memberships.find((m) => String(m._id) === String(c.membershipId)),
        }));
      const chain = {
        populate: () => chain,
        sort: () => chain,
        limit: async (n) => list.slice(0, n),
        then: (res, rej) => Promise.resolve(list).then(res, rej),
      };
      return chain;
    }),
    test.mock.method(CancellationRequest, 'countDocuments', async (q = {}) =>
      cancellations.filter(
        (c) =>
          (!q.status || c.status === q.status) &&
          (!q.staffNotificationStatus || c.staffNotificationStatus === q.staffNotificationStatus)
      ).length
    ),
    test.mock.method(CancellationRequest, 'create', async (data) => {
      const doc = attachSave({
        _id: new mongoose.Types.ObjectId(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data,
      });
      cancellations.push(doc);
      return doc;
    }),
    test.mock.method(QRVerificationHistory, 'create', async (data) => {
      const doc = { _id: new mongoose.Types.ObjectId(), ...data };
      verifications.push(doc);
      return doc;
    }),
    test.mock.method(QRVerificationHistory, 'find', () => {
      const list = [...verifications]
        .sort((a, b) => b.scannedAt - a.scannedAt)
        .map((v) => ({
          ...v,
          memberId: v.memberId ? users.find((u) => String(u._id) === String(v.memberId)) : null,
          membershipId: v.membershipId
            ? memberships.find((m) => String(m._id) === String(v.membershipId))
            : null,
          verifiedBy: users.find((u) => String(u._id) === String(v.verifiedBy)),
        }));
      const chain = {
        populate: () => chain,
        sort: () => chain,
        limit: async (n) => list.slice(0, n),
      };
      return chain;
    }),
    test.mock.method(emailService, 'sendMail', async (msg) => {
      emails.push(msg);
      return { messageId: `e2e_${emails.length}` };
    }),
  ];

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Register & extract 6-digit OTP from email text
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'E2E Member',
        email: 'e2e@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(regRes.status, 201);
    const verifyOtpMatch = emails[0].text.match(/verification code is:\s*(\d{6})/i);
    assert.ok(verifyOtpMatch);

    // 2. Verify Email with 6-digit OTP
    const verifyEmailRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'e2e@example.com', otp: verifyOtpMatch[1] }),
    });
    assert.equal(verifyEmailRes.status, 200);

    // 3. Login with Remember Me
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'e2e@example.com',
        password: 'StrongPassword123',
        rememberMe: true,
      }),
    });
    assert.equal(loginRes.status, 200);
    const memberCookie = loginRes.headers
      .getSetCookie()
      .find((c) => c.startsWith('fitforge_token='))
      .split(';')[0];

    // 4. Create Order for 1-Month plan & verify payment
    const plansRes = await fetch(`${baseUrl}/plans`);
    const plansBody = await plansRes.json();
    const monthlyPlan = plansBody.data.plans[0];

    const order1Res = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({ planId: String(monthlyPlan._id) }),
    });
    assert.equal(order1Res.status, 201);
    const order1Id = (await order1Res.json()).data.orderId;

    const sig1 = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${order1Id}|pay_e2e_1`)
      .digest('hex');

    const verify1Res = await fetch(`${baseUrl}/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({
        razorpay_order_id: order1Id,
        razorpay_payment_id: 'pay_e2e_1',
        razorpay_signature: sig1,
      }),
    });
    assert.equal(verify1Res.status, 200);
    const activeMembershipId = (await verify1Res.json()).data.membership._id;

    // 5. Early Renewal for 1-Year plan -> queued after Monthly expiry
    const yearlyPlan = plansBody.data.plans[1];
    const order2Res = await fetch(`${baseUrl}/payments/create-order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({ planId: String(yearlyPlan._id) }),
    });
    const order2Data = (await order2Res.json()).data;
    assert.equal(order2Data.isRenewal, true);

    const sig2 = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${order2Data.orderId}|pay_e2e_2`)
      .digest('hex');

    const verify2Res = await fetch(`${baseUrl}/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({
        razorpay_order_id: order2Data.orderId,
        razorpay_payment_id: 'pay_e2e_2',
        razorpay_signature: sig2,
      }),
    });
    assert.equal(verify2Res.status, 200);
    const queuedMembership = (await verify2Res.json()).data.membership;
    assert.equal(queuedMembership.status, 'queued');

    // 6. Member views My Membership & regenerates QR
    const myMemRes = await fetch(`${baseUrl}/memberships/my-membership`, {
      headers: { Cookie: memberCookie },
    });
    assert.equal(myMemRes.status, 200);
    const myMemBody = await myMemRes.json();
    assert.match(myMemBody.data.currentMembership.qrDataUrl, /^data:image\/png;base64,/);
    const oldQrToken = myMemBody.data.currentMembership.qrToken;

    const regenRes = await fetch(`${baseUrl}/memberships/regenerate-qr`, {
      method: 'POST',
      headers: { Cookie: memberCookie },
    });
    assert.equal(regenRes.status, 200);
    const newQrToken = (await regenRes.json()).data.qrToken;
    assert.notEqual(newQrToken, oldQrToken);

    // 7. Member submits cancellation request
    const cancelRes = await fetch(`${baseUrl}/cancellations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: memberCookie },
      body: JSON.stringify({
        membershipId: activeMembershipId,
        reason: 'E2E test cancellation',
      }),
    });
    assert.equal(cancelRes.status, 201);
    const cancelId = (await cancelRes.json()).data.cancellationRequest._id;

    // 8. Provision staff user directly and log in via shared /api/auth/login
    const staffPasswordHash = users[0].passwordHash;
    await User.create({
      fullName: 'E2E Staff',
      email: 'staff-e2e@example.com',
      passwordHash: staffPasswordHash,
      role: 'staff',
      isEmailVerified: true,
    });
    const staffLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'staff-e2e@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(staffLoginRes.status, 200);
    const staffCookie = staffLoginRes.headers
      .getSetCookie()
      .find((c) => c.startsWith('fitforge_token='))
      .split(';')[0];

    // 9. Staff verifies regenerated QR PNG image + approves cancellation
    const qrBuffer = await QRCode.toBuffer(newQrToken);
    const qrForm = new FormData();
    qrForm.append('qrImage', new Blob([qrBuffer], { type: 'image/png' }), 'member-qr.png');
    const staffVerifyRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: staffCookie },
      body: qrForm,
    });
    assert.equal(staffVerifyRes.status, 200);
    assert.equal((await staffVerifyRes.json()).data.result, 'valid');

    const approveRes = await fetch(`${baseUrl}/staff/cancellations/${cancelId}/approve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: staffCookie },
      body: JSON.stringify({ confirmApproval: true }),
    });
    assert.equal(approveRes.status, 200);
    const approveBody = await approveRes.json();
    assert.equal(approveBody.data.membershipStatus, 'cancelled_at_period_end');
    assert.equal(approveBody.data.unreadNotificationCount, 0);

    // 10. QR remains valid while within paid period after approval
    const qrForm2 = new FormData();
    qrForm2.append('qrImage', new Blob([qrBuffer], { type: 'image/png' }), 'member-qr-2.png');
    const stillValidRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: staffCookie },
      body: qrForm2,
    });
    assert.equal((await stillValidRes.json()).data.result, 'valid');
  } finally {
    server.close();
    mocks.forEach((m) => m.mock.restore());
  }
});
