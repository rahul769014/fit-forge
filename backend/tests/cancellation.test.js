import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.STAFF_NOTIFICATION_EMAIL = 'desk-alerts@example.com';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: Membership } = await import('../models/Membership.js');
const { default: CancellationRequest } = await import('../models/CancellationRequest.js');
const { default: emailService } = await import('../services/email.service.js');
const { signAuthToken } = await import('../utils/tokens.js');

test('Cancellation workflow: eligibility, duplicate guard, withdraw, reject (mandatory reason), resubmit, approve (explicit confirm + paid period end), and notifications', async () => {
  const memberA = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Ananya Member',
    email: 'ananya@example.com',
    role: 'member',
    isEmailVerified: true,
    isActive: true,
  };
  const memberB = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Other Member',
    email: 'other@example.com',
    role: 'member',
    isEmailVerified: true,
    isActive: true,
  };
  const staffUser = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Staff Reviewer',
    email: 'staff@example.com',
    role: 'staff',
    isEmailVerified: true,
    isActive: true,
  };

  const now = new Date();
  const paidEndDate = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  const expiredEndDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);

  const activeMembership = {
    _id: new mongoose.Types.ObjectId(),
    userId: memberA._id,
    planId: new mongoose.Types.ObjectId(),
    paymentId: new mongoose.Types.ObjectId(),
    planNameSnapshot: 'Half-Yearly Membership',
    durationMonthsSnapshot: 6,
    pricePaidInPaise: 700000,
    startDate: new Date(now.getTime() - 120 * 24 * 60 * 60 * 1000),
    endDate: paidEndDate,
    status: 'active',
    qrToken: 'ff_qr_cancel_test_active',
  };
  const expiredMembership = {
    _id: new mongoose.Types.ObjectId(),
    userId: memberA._id,
    planId: new mongoose.Types.ObjectId(),
    paymentId: new mongoose.Types.ObjectId(),
    planNameSnapshot: 'Monthly Membership',
    durationMonthsSnapshot: 1,
    pricePaidInPaise: 150000,
    startDate: new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000),
    endDate: expiredEndDate,
    status: 'expired',
    qrToken: 'ff_qr_cancel_test_expired',
  };
  const memberships = [activeMembership, expiredMembership];
  memberships.forEach((m) => {
    m.save = async () => m;
  });

  const requests = [];
  const emailLog = [];

  const attachRequestHelpers = (doc) => {
    doc.save = async () => doc;
    return doc;
  };

  const userFindByIdMock = test.mock.method(User, 'findById', async (id) =>
    [memberA, memberB, staffUser].find((u) => String(u._id) === String(id)) || null
  );
  const memFindMock = test.mock.method(Membership, 'find', async (query = {}) =>
    memberships.filter(
      (m) =>
        String(m.userId) === String(query.userId) &&
        (!query.status?.$in || query.status.$in.includes(m.status))
    )
  );
  const memFindByIdMock = test.mock.method(Membership, 'findById', async (id) =>
    memberships.find((m) => String(m._id) === String(id)) || null
  );

  const reqFindOneMock = test.mock.method(CancellationRequest, 'findOne', async (query = {}) =>
    requests.find(
      (r) =>
        (!query.membershipId || String(r.membershipId) === String(query.membershipId)) &&
        (!query.status || r.status === query.status)
    ) || null
  );

  const buildPopulatedRequest = (r) => ({
    ...r,
    userId: [memberA, memberB].find((u) => String(u._id) === String(r.userId)) || r.userId,
    membershipId:
      memberships.find((m) => String(m._id) === String(r.membershipId)) || r.membershipId,
    reviewedBy: r.reviewedBy ? staffUser : undefined,
    save: r.save,
  });

  const reqFindByIdMock = test.mock.method(CancellationRequest, 'findById', (id) => {
    const raw = requests.find((r) => String(r._id) === String(id)) || null;
    const populatedFields = new Set();

    const resolveDoc = () => {
      if (!raw) return null;
      if (populatedFields.size === 0) return raw;
      const populated = { ...raw };
      if (populatedFields.has('userId')) {
        populated.userId =
          [memberA, memberB].find((u) => String(u._id) === String(raw.userId)) ||
          raw.userId;
      }
      if (populatedFields.has('membershipId')) {
        populated.membershipId =
          memberships.find((m) => String(m._id) === String(raw.membershipId)) ||
          raw.membershipId;
      }
      if (populatedFields.has('reviewedBy') && raw.reviewedBy) {
        populated.reviewedBy = staffUser;
      }
      populated.save = async () => {
        Object.assign(raw, {
          status: populated.status,
          effectiveEndDate: populated.effectiveEndDate,
          reviewedBy: populated.reviewedBy?._id || populated.reviewedBy,
          reviewedAt: populated.reviewedAt,
          rejectionReason: populated.rejectionReason,
          staffNotes: populated.staffNotes,
          staffNotificationStatus: populated.staffNotificationStatus,
          updatedAt: new Date(),
        });
        return populated;
      };
      return populated;
    };

    const chain = {
      populate: (field) => {
        populatedFields.add(field);
        return chain;
      },
      then: (res, rej) => Promise.resolve(resolveDoc()).then(res, rej),
    };
    return chain;
  });

  const reqFindMock = test.mock.method(CancellationRequest, 'find', (query = {}) => {
    const filtered = requests
      .filter((r) => {
        if (query.userId && String(r.userId) !== String(query.userId)) return false;
        if (typeof query.status === 'string' && r.status !== query.status) return false;
        if (query.status?.$in && !query.status.$in.includes(r.status)) return false;
        return true;
      })
      .map(buildPopulatedRequest);

    const chain = {
      populate: () => chain,
      sort: () => chain,
      limit: async (n) => filtered.slice(0, n),
      then: (res, rej) => Promise.resolve(filtered).then(res, rej),
    };
    return chain;
  });

  const reqCountMock = test.mock.method(
    CancellationRequest,
    'countDocuments',
    async (query = {}) =>
      requests.filter(
        (r) =>
          (!query.status || r.status === query.status) &&
          (!query.staffNotificationStatus ||
            r.staffNotificationStatus === query.staffNotificationStatus)
      ).length
  );

  const reqCreateMock = test.mock.method(CancellationRequest, 'create', async (data) => {
    const doc = attachRequestHelpers({
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    });
    requests.push(doc);
    return doc;
  });

  const mailMocks = [
    test.mock.method(emailService, 'sendCancellationSubmittedEmail', async (p) => {
      emailLog.push({ type: 'submitted', ...p });
      return { messageId: 'm1' };
    }),
    test.mock.method(emailService, 'sendStaffCancellationAlertEmail', async (p) => {
      emailLog.push({ type: 'staff_alert', ...p });
      return { messageId: 'm2' };
    }),
    test.mock.method(emailService, 'sendCancellationApprovedEmail', async (p) => {
      emailLog.push({ type: 'approved', ...p });
      return { messageId: 'm3' };
    }),
    test.mock.method(emailService, 'sendCancellationRejectedEmail', async (p) => {
      emailLog.push({ type: 'rejected', ...p });
      return { messageId: 'm4' };
    }),
  ];

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const tokenA = signAuthToken(memberA, false);
  const tokenB = signAuthToken(memberB, false);
  const staffToken = signAuthToken(staffUser, false);

  try {
    // 1. Expired membership cannot submit cancellation request
    const expCancelRes = await fetch(`${baseUrl}/cancellations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ membershipId: String(expiredMembership._id) }),
    });
    assert.equal(expCancelRes.status, 400);

    // 2. Active membership submits cancellation request (reason optional)
    const submit1Res = await fetch(`${baseUrl}/cancellations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ membershipId: String(activeMembership._id) }),
    });
    assert.equal(submit1Res.status, 201);
    const submit1Body = await submit1Res.json();
    const req1Id = submit1Body.data.cancellationRequest._id;
    assert.equal(emailLog.filter((e) => e.type === 'submitted').length, 1);
    assert.equal(emailLog.filter((e) => e.type === 'staff_alert').length, 1);

    // 3. Duplicate pending request rejected (409)
    const dupRes = await fetch(`${baseUrl}/cancellations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({ membershipId: String(activeMembership._id) }),
    });
    assert.equal(dupRes.status, 409);

    // 4. Member B cannot withdraw Member A's request (403)
    const crossWithdraw = await fetch(`${baseUrl}/cancellations/${req1Id}/withdraw`, {
      method: 'PATCH',
      headers: { Cookie: `fitforge_token=${tokenB}` },
    });
    assert.equal(crossWithdraw.status, 403);

    // 5. Member A withdraws pending request -> clears notification count
    const withdrawRes = await fetch(`${baseUrl}/cancellations/${req1Id}/withdraw`, {
      method: 'PATCH',
      headers: { Cookie: `fitforge_token=${tokenA}` },
    });
    assert.equal(withdrawRes.status, 200);
    assert.equal(requests[0].status, 'withdrawn');
    assert.equal(requests[0].staffNotificationStatus, 'resolved');

    // 6. Member A submits a second request with reason -> staff sees pending count = 1
    const submit2Res = await fetch(`${baseUrl}/cancellations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        membershipId: String(activeMembership._id),
        reason: 'Moving cities next month',
      }),
    });
    assert.equal(submit2Res.status, 201);
    const req2Id = (await submit2Res.json()).data.cancellationRequest._id;

    // Member blocked from staff cancellations list
    const memberStaffList = await fetch(`${baseUrl}/staff/cancellations`, {
      headers: { Cookie: `fitforge_token=${tokenA}` },
    });
    assert.equal(memberStaffList.status, 403);

    const staffListRes = await fetch(`${baseUrl}/staff/cancellations`, {
      headers: { Cookie: `fitforge_token=${staffToken}` },
    });
    assert.equal(staffListRes.status, 200);
    const staffListBody = await staffListRes.json();
    assert.equal(staffListBody.data.pendingCount, 1);
    assert.equal(staffListBody.data.unreadNotificationCount, 1);
    assert.equal(staffListBody.data.pendingRequests.length, 1);
    assert.equal(staffListBody.data.processedRequests.length, 1);

    // 7. Staff reject requires mandatory rejectionReason
    const badRejectRes = await fetch(`${baseUrl}/staff/cancellations/${req2Id}/reject`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${staffToken}`,
      },
      body: JSON.stringify({ rejectionReason: '  ' }),
    });
    assert.equal(badRejectRes.status, 400);
    assert.equal((await badRejectRes.json()).code, 'REJECTION_REASON_REQUIRED');

    const rejectRes = await fetch(`${baseUrl}/staff/cancellations/${req2Id}/reject`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${staffToken}`,
      },
      body: JSON.stringify({ rejectionReason: 'Minimum lock-in period verification required.' }),
    });
    assert.equal(rejectRes.status, 200);
    const rejectBody = await rejectRes.json();
    assert.equal(rejectBody.data.unreadNotificationCount, 0);
    assert.equal(activeMembership.status, 'active');
    assert.equal(emailLog.filter((e) => e.type === 'rejected').length, 1);

    // 8. Member CAN submit a new request after rejection
    const submit3Res = await fetch(`${baseUrl}/cancellations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${tokenA}`,
      },
      body: JSON.stringify({
        membershipId: String(activeMembership._id),
        reason: 'Follow-up after speaking with front desk',
      }),
    });
    assert.equal(submit3Res.status, 201);
    const req3Id = (await submit3Res.json()).data.cancellationRequest._id;

    // 9. Staff approve requires explicit confirmation (confirmApproval: true)
    const unconfirmedApprove = await fetch(`${baseUrl}/staff/cancellations/${req3Id}/approve`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${staffToken}`,
      },
      body: JSON.stringify({}),
    });
    assert.equal(unconfirmedApprove.status, 400);
    assert.equal((await unconfirmedApprove.json()).code, 'APPROVAL_CONFIRMATION_REQUIRED');

    const approveRes = await fetch(`${baseUrl}/staff/cancellations/${req3Id}/approve`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${staffToken}`,
      },
      body: JSON.stringify({ confirmApproval: true }),
    });
    assert.equal(approveRes.status, 200);
    const approveBody = await approveRes.json();
    assert.equal(approveBody.data.membershipStatus, 'cancelled_at_period_end');
    assert.equal(
      new Date(approveBody.data.effectiveEndDate).toISOString(),
      paidEndDate.toISOString()
    );
    assert.equal(approveBody.data.unreadNotificationCount, 0);
    assert.equal(emailLog.filter((e) => e.type === 'approved').length, 1);

    // 10. Status filter works on /staff/cancellations?status=approved
    const filteredRes = await fetch(`${baseUrl}/staff/cancellations?status=approved`, {
      headers: { Cookie: `fitforge_token=${staffToken}` },
    });
    assert.equal(filteredRes.status, 200);
    assert.equal((await filteredRes.json()).data.requests.length, 1);
  } finally {
    server.close();
    userFindByIdMock.mock.restore();
    memFindMock.mock.restore();
    memFindByIdMock.mock.restore();
    reqFindOneMock.mock.restore();
    reqFindByIdMock.mock.restore();
    reqFindMock.mock.restore();
    reqCountMock.mock.restore();
    reqCreateMock.mock.restore();
    mailMocks.forEach((m) => m.mock.restore());
  }
});
