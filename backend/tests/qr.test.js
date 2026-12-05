import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import QRCode from 'qrcode';
import { PNG } from 'pngjs';

process.env.NODE_ENV = 'test';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: Membership } = await import('../models/Membership.js');
const { default: QRVerificationHistory } = await import('../models/QRVerificationHistory.js');
const { default: emailService } = await import('../services/email.service.js');
const { signAuthToken } = await import('../utils/tokens.js');

function buildBlankPngBuffer() {
  const png = new PNG({ width: 32, height: 32 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = 255;
    png.data[i + 1] = 255;
    png.data[i + 2] = 255;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

test('QR regeneration cooldown, old QR invalidation, image-upload verification, status checks, and 90-day audit history', async () => {
  const memberUser = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Rohan Lifter',
    email: 'rohan@example.com',
    role: 'member',
    isEmailVerified: true,
    isActive: true,
  };
  const staffUser = {
    _id: new mongoose.Types.ObjectId(),
    fullName: 'Desk Staff',
    email: 'staff@example.com',
    role: 'staff',
    isEmailVerified: true,
    isActive: true,
  };

  const now = new Date();
  const futureDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const memberships = [
    {
      _id: new mongoose.Types.ObjectId(),
      userId: memberUser._id,
      planId: new mongoose.Types.ObjectId(),
      paymentId: new mongoose.Types.ObjectId(),
      planNameSnapshot: 'Yearly Membership',
      durationMonthsSnapshot: 12,
      pricePaidInPaise: 1200000,
      startDate: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
      endDate: futureDate,
      status: 'active',
      qrToken: 'ff_qr_initial_active_token',
      qrLastRegeneratedAt: null,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      userId: memberUser._id,
      planId: new mongoose.Types.ObjectId(),
      paymentId: new mongoose.Types.ObjectId(),
      planNameSnapshot: 'Monthly Membership',
      durationMonthsSnapshot: 1,
      pricePaidInPaise: 150000,
      startDate: new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000),
      endDate: pastDate,
      status: 'expired',
      qrToken: 'ff_qr_expired_token',
      qrLastRegeneratedAt: null,
    },
    {
      _id: new mongoose.Types.ObjectId(),
      userId: memberUser._id,
      planId: new mongoose.Types.ObjectId(),
      paymentId: new mongoose.Types.ObjectId(),
      planNameSnapshot: 'Half-Yearly Membership',
      durationMonthsSnapshot: 6,
      pricePaidInPaise: 700000,
      startDate: futureDate,
      endDate: new Date(futureDate.getTime() + 180 * 24 * 60 * 60 * 1000),
      status: 'pending',
      qrToken: 'ff_qr_pending_token',
      qrLastRegeneratedAt: null,
    },
  ];
  memberships.forEach((m) => {
    m.save = async () => m;
  });

  const historyRecords = [];
  const sentQrEmails = [];

  const userFindByIdMock = test.mock.method(User, 'findById', (id) => {
    const found =
      [memberUser, staffUser].find((u) => String(u._id) === String(id)) || null;
    return {
      select: async () => found,
      then: (res, rej) => Promise.resolve(found).then(res, rej),
    };
  });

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
  const memFindOneMock = test.mock.method(Membership, 'findOne', (query = {}) => {
    let found = null;
    if (query.qrToken) {
      found = memberships.find((m) => m.qrToken === query.qrToken) || null;
      return Promise.resolve(found);
    }
    const matches = memberships
      .filter(
        (m) =>
          String(m.userId) === String(query.userId) &&
          (!query.status?.$in || query.status.$in.includes(m.status)) &&
          (!query.endDate?.$gt || m.endDate > query.endDate.$gt)
      )
      .sort((a, b) => b.endDate - a.endDate);
    found = matches[0] || null;
    return {
      sort: async () => found,
      then: (res, rej) => Promise.resolve(found).then(res, rej),
    };
  });

  const histCreateMock = test.mock.method(
    QRVerificationHistory,
    'create',
    async (data) => {
      const rec = { _id: new mongoose.Types.ObjectId(), ...data };
      historyRecords.push(rec);
      return rec;
    }
  );
  const histFindMock = test.mock.method(QRVerificationHistory, 'find', () => {
    const populated = [...historyRecords]
      .sort((a, b) => b.scannedAt - a.scannedAt)
      .map((rec) => ({
        ...rec,
        memberId: rec.memberId ? { _id: memberUser._id, fullName: memberUser.fullName } : null,
        membershipId: rec.membershipId
          ? memberships.find((m) => String(m._id) === String(rec.membershipId))
          : null,
        verifiedBy: { _id: staffUser._id, fullName: staffUser.fullName },
      }));
    const chain = {
      populate: () => chain,
      sort: () => chain,
      limit: async (n) => populated.slice(0, n),
    };
    return chain;
  });

  const qrMailMock = test.mock.method(
    emailService,
    'sendQrRegeneratedEmail',
    async (payload) => {
      sentQrEmails.push(payload);
      return { messageId: 'mock-qr-mail' };
    }
  );

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const memberToken = signAuthToken(memberUser, false);
  const staffToken = signAuthToken(staffUser, false);

  try {
    // 1. Role guards: member blocked from staff verify; staff blocked from member QR regeneration
    const memberTryVerify = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: `fitforge_token=${memberToken}`,
      },
      body: JSON.stringify({ qrToken: 'ff_qr_initial_active_token' }),
    });
    assert.equal(memberTryVerify.status, 403);

    const staffTryRegen = await fetch(`${baseUrl}/memberships/regenerate-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
    });
    assert.equal(staffTryRegen.status, 403);

    // 2. Staff verifies uploaded PNG QR image of active membership
    const initialQrPng = await QRCode.toBuffer('ff_qr_initial_active_token');
    const form1 = new FormData();
    form1.append('qrImage', new Blob([initialQrPng], { type: 'image/png' }), 'pass.png');

    const verifyActiveRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: form1,
    });
    assert.equal(verifyActiveRes.status, 200);
    const verifyActiveBody = await verifyActiveRes.json();
    assert.equal(verifyActiveBody.data.result, 'valid');
    assert.equal(verifyActiveBody.data.fullName, 'Rohan Lifter');
    assert.equal(verifyActiveBody.data.memberId, String(memberUser._id));
    assert.equal(verifyActiveBody.data.planName, 'Yearly Membership');
    assert.equal(verifyActiveBody.data.membershipStatus, 'active');
    assert.equal(verifyActiveBody.data.email, undefined);

    // 3. Member regenerates QR: generates new token, sends email, and invalidates old QR
    const regenRes = await fetch(`${baseUrl}/memberships/regenerate-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${memberToken}` },
    });
    assert.equal(regenRes.status, 200);
    const regenBody = await regenRes.json();
    assert.ok(regenBody.data.qrToken);
    assert.notEqual(regenBody.data.qrToken, 'ff_qr_initial_active_token');
    assert.match(regenBody.data.qrDataUrl, /^data:image\/png;base64,/);
    assert.equal(sentQrEmails.length, 1);

    // 4. Second regeneration within 24 hours rejected (429 cooldown)
    const cooldownRes = await fetch(`${baseUrl}/memberships/regenerate-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${memberToken}` },
    });
    assert.equal(cooldownRes.status, 429);
    const cooldownBody = await cooldownRes.json();
    assert.equal(cooldownBody.code, 'QR_REGENERATION_COOLDOWN');

    // 5. Old QR image is immediately invalid / not_found
    const oldForm = new FormData();
    oldForm.append('qrImage', new Blob([initialQrPng], { type: 'image/png' }), 'old.png');
    const oldVerifyRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: oldForm,
    });
    assert.equal(oldVerifyRes.status, 200);
    const oldVerifyBody = await oldVerifyRes.json();
    assert.equal(oldVerifyBody.data.result, 'not_found');

    // 6. New regenerated QR image verifies cleanly
    const newQrPng = await QRCode.toBuffer(regenBody.data.qrToken);
    const newForm = new FormData();
    newForm.append('qrImage', new Blob([newQrPng], { type: 'image/png' }), 'new.png');
    const newVerifyRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: newForm,
    });
    const newVerifyBody = await newVerifyRes.json();
    assert.equal(newVerifyBody.data.result, 'valid');

    // 7. Expired and Pending QR images return expired and invalid
    const expPng = await QRCode.toBuffer('ff_qr_expired_token');
    const expForm = new FormData();
    expForm.append('qrImage', new Blob([expPng], { type: 'image/png' }), 'exp.png');
    const expRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: expForm,
    });
    assert.equal((await expRes.json()).data.result, 'expired');

    const pendPng = await QRCode.toBuffer('ff_qr_pending_token');
    const pendForm = new FormData();
    pendForm.append('qrImage', new Blob([pendPng], { type: 'image/png' }), 'pend.png');
    const pendRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: pendForm,
    });
    assert.equal((await pendRes.json()).data.result, 'invalid');

    // 8. Blank image without QR code returns 400; non-image file returns 400
    const blankForm = new FormData();
    blankForm.append(
      'qrImage',
      new Blob([buildBlankPngBuffer()], { type: 'image/png' }),
      'blank.png'
    );
    const blankRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: blankForm,
    });
    assert.equal(blankRes.status, 400);

    const textForm = new FormData();
    textForm.append('qrImage', new Blob(['not an image'], { type: 'text/plain' }), 'bad.txt');
    const badMimeRes = await fetch(`${baseUrl}/staff/verify-qr`, {
      method: 'POST',
      headers: { Cookie: `fitforge_token=${staffToken}` },
      body: textForm,
    });
    assert.equal(badMimeRes.status, 400);

    // 9. Verification history records Member ID, result, scannedAt, and staff account
    const histRes = await fetch(`${baseUrl}/staff/verifications`, {
      headers: { Cookie: `fitforge_token=${staffToken}` },
    });
    assert.equal(histRes.status, 200);
    const histBody = await histRes.json();
    assert.equal(histBody.data.verifications.length, 5);
    assert.equal(histBody.data.verifications[0].verifiedBy.id, String(staffUser._id));
  } finally {
    server.close();
    userFindByIdMock.mock.restore();
    memFindMock.mock.restore();
    memFindByIdMock.mock.restore();
    memFindOneMock.mock.restore();
    histCreateMock.mock.restore();
    histFindMock.mock.restore();
    qrMailMock.mock.restore();
  }
});
