import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');
const { default: emailService, parseFromAddress } = await import('../services/email.service.js');
const { requireRole } = await import('../middleware/auth.middleware.js');
const { env, getServiceReadiness } = await import('../config/env.js');
const { hashOtp } = await import('../utils/tokens.js');

function createInMemoryUserStore() {
  const users = [];

  const attachSave = (doc) => {
    doc.save = async () => doc;
    return doc;
  };

  const makeQuery = (result) => ({
    select: async () => result,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  });

  const mocks = [
    test.mock.method(User, 'findOne', (query = {}) => {
      let found = null;
      if (query.email) {
        found = users.find((u) => u.email === String(query.email).toLowerCase()) || null;
      } else if (query.passwordResetTokenHash) {
        found =
          users.find(
            (u) =>
              u.passwordResetTokenHash === query.passwordResetTokenHash &&
              u.passwordResetExpiresAt > new Date()
          ) || null;
      }
      return makeQuery(found);
    }),
    test.mock.method(User, 'findById', (id) => {
      const found = users.find((u) => String(u._id) === String(id)) || null;
      return makeQuery(found);
    }),
    test.mock.method(User, 'create', async (data) => {
      const doc = attachSave({
        _id: new mongoose.Types.ObjectId(),
        role: 'member',
        isEmailVerified: false,
        emailVerificationAttempts: 0,
        isActive: true,
        createdAt: new Date(),
        ...data,
      });
      users.push(doc);
      return doc;
    }),
    test.mock.method(User, 'deleteOne', async (query = {}) => {
      const idx = users.findIndex((u) => String(u._id) === String(query._id));
      if (idx >= 0) {
        users.splice(idx, 1);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    }),
  ];

  return {
    users,
    attachSave,
    restore: () => mocks.forEach((m) => m.mock.restore()),
  };
}

function extractAuthCookie(setCookieHeaders) {
  const header = (setCookieHeaders || []).find((c) => c.startsWith('fitforge_token='));
  if (!header) return null;
  return {
    raw: header,
    cookiePair: header.split(';')[0],
  };
}

test('Auth lifecycle: register with 6-digit OTP, verify email, login (session vs 30d rememberMe), protected routes, password reset, and logout', async () => {
  const store = createInMemoryUserStore();
  const sentVerificationOtps = [];
  const sentResetTokens = [];

  const verifyMailMock = test.mock.method(
    emailService,
    'sendVerificationEmail',
    async ({ to, otp }) => {
      sentVerificationOtps.push({ to, otp });
      return { messageId: 'mock-verify-id' };
    }
  );
  const resetMailMock = test.mock.method(
    emailService,
    'sendPasswordResetEmail',
    async ({ to, resetToken }) => {
      sentResetTokens.push({ to, resetToken });
      return { messageId: 'mock-reset-id' };
    }
  );

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Register ignores client-supplied role, stores hashed 6-digit OTP with ~5 min expiry, never leaks OTP in response
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Jane Member',
        email: 'jane@example.com',
        password: 'Password123',
        role: 'staff',
      }),
    });
    assert.equal(regRes.status, 201);
    const regBody = await regRes.json();
    assert.equal(regBody.data.expiresInSeconds, 300);
    assert.equal(regBody.data.otp, undefined);
    assert.equal(store.users.length, 1);
    assert.equal(store.users[0].role, 'member');
    assert.equal(store.users[0].isEmailVerified, false);
    assert.notEqual(store.users[0].passwordHash, 'Password123');
    assert.equal(sentVerificationOtps.length, 1);
    assert.match(sentVerificationOtps[0].otp, /^\d{6}$/);
    assert.equal(
      store.users[0].emailVerificationOtpHash,
      hashOtp('jane@example.com', sentVerificationOtps[0].otp)
    );
    const ttlMs = store.users[0].emailVerificationExpiresAt.getTime() - Date.now();
    assert.ok(ttlMs > 4 * 60 * 1000 && ttlMs <= 5 * 60 * 1000);

    // 2. Duplicate email rejected
    const dupRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Jane Member',
        email: 'jane@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(dupRes.status, 409);

    // 3. Unverified user blocked from logging in
    const unverifiedLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jane@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(unverifiedLoginRes.status, 403);
    const unverifiedBody = await unverifiedLoginRes.json();
    assert.equal(unverifiedBody.code, 'EMAIL_NOT_VERIFIED');

    // 4. Resend cooldown blocks immediate resend (< 30s)
    const fastResendRes = await fetch(`${baseUrl}/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com' }),
    });
    assert.equal(fastResendRes.status, 429);

    // 5. Incorrect OTP increments attempts and rejects
    const firstOtp = sentVerificationOtps[0].otp;
    const wrongOtp = firstOtp === '000000' ? '000001' : '000000';
    const badVerifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com', otp: wrongOtp }),
    });
    assert.equal(badVerifyRes.status, 400);
    assert.equal(store.users[0].emailVerificationAttempts, 1);

    // 6. Resend after cooldown issues a new OTP, resets attempts, and invalidates old OTP
    store.users[0].emailVerificationLastSentAt = new Date(Date.now() - 35 * 1000);
    const resendRes = await fetch(`${baseUrl}/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com' }),
    });
    assert.equal(resendRes.status, 200);
    assert.equal(sentVerificationOtps.length, 2);
    assert.equal(store.users[0].emailVerificationAttempts, 0);

    const newOtp = sentVerificationOtps[1].otp;
    if (firstOtp !== newOtp) {
      const staleOtpRes = await fetch(`${baseUrl}/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'jane@example.com', otp: firstOtp }),
      });
      assert.equal(staleOtpRes.status, 400);
    }

    // 7. Valid OTP verifies email and is single-use
    const verifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com', otp: newOtp }),
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(store.users[0].isEmailVerified, true);

    const reuseVerifyRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com', otp: newOtp }),
    });
    assert.equal(reuseVerifyRes.status, 400);

    // 8. Wrong password rejected
    const badPassRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jane@example.com',
        password: 'WrongPassword',
      }),
    });
    assert.equal(badPassRes.status, 401);

    // 9. Login without Remember Me sets browser-session cookie (no Max-Age)
    const sessionLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jane@example.com',
        password: 'Password123',
        rememberMe: false,
      }),
    });
    assert.equal(sessionLoginRes.status, 200);
    const sessionCookie = extractAuthCookie(sessionLoginRes.headers.getSetCookie());
    assert.ok(sessionCookie);
    assert.match(sessionCookie.raw, /HttpOnly/i);
    assert.doesNotMatch(sessionCookie.raw, /Max-Age=/i);

    // 10. Login with Remember Me sets 30-day Max-Age cookie
    const rememberLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jane@example.com',
        password: 'Password123',
        rememberMe: true,
      }),
    });
    assert.equal(rememberLoginRes.status, 200);
    const rememberCookie = extractAuthCookie(rememberLoginRes.headers.getSetCookie());
    assert.ok(rememberCookie);
    assert.match(rememberCookie.raw, /Max-Age=2592000/i);

    // 11. Protected endpoints require auth and enforce member role
    const unauthMe = await fetch(`${baseUrl}/auth/me`);
    assert.equal(unauthMe.status, 401);

    const memberMe = await fetch(`${baseUrl}/auth/me`, {
      headers: { Cookie: rememberCookie.cookiePair },
    });
    assert.equal(memberMe.status, 200);
    const memberMeBody = await memberMe.json();
    assert.equal(memberMeBody.data.user.role, 'member');

    const memberProfile = await fetch(`${baseUrl}/member/profile`, {
      headers: { Cookie: rememberCookie.cookiePair },
    });
    assert.equal(memberProfile.status, 200);

    // 12. Staff account shares login but is blocked from member-only route (403)
    const staffPasswordHash = store.users[0].passwordHash;
    store.attachSave(
      await User.create({
        fullName: 'Staff Operator',
        email: 'staff@example.com',
        passwordHash: staffPasswordHash,
        role: 'staff',
        isEmailVerified: true,
      })
    );

    const staffLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'staff@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(staffLoginRes.status, 200);
    const staffLoginBody = await staffLoginRes.json();
    assert.equal(staffLoginBody.data.user.role, 'staff');
    const staffCookie = extractAuthCookie(staffLoginRes.headers.getSetCookie());

    const staffOnMemberRoute = await fetch(`${baseUrl}/member/profile`, {
      headers: { Cookie: staffCookie.cookiePair },
    });
    assert.equal(staffOnMemberRoute.status, 403);

    // 13. Forgot password + single-use reset password + login with new password (unchanged)
    const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'jane@example.com' }),
    });
    assert.equal(forgotRes.status, 200);
    assert.equal(sentResetTokens.length, 1);

    const resetRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: sentResetTokens[0].resetToken,
        newPassword: 'NewStrongPassword456',
      }),
    });
    assert.equal(resetRes.status, 200);

    const reuseResetRes = await fetch(`${baseUrl}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: sentResetTokens[0].resetToken,
        newPassword: 'AnotherPassword789',
      }),
    });
    assert.equal(reuseResetRes.status, 400);

    const newPassLoginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'jane@example.com',
        password: 'NewStrongPassword456',
      }),
    });
    assert.equal(newPassLoginRes.status, 200);

    // 14. Logout clears cookie
    const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: rememberCookie.cookiePair },
    });
    assert.equal(logoutRes.status, 200);
    const clearedCookie = extractAuthCookie(logoutRes.headers.getSetCookie());
    assert.ok(clearedCookie);
    assert.match(clearedCookie.raw, /Expires=Thu, 01 Jan 1970/i);
  } finally {
    server.close();
    store.restore();
    verifyMailMock.mock.restore();
    resetMailMock.mock.restore();
  }
});

test('OTP security: expired OTP, max failed attempts lockout, and SMTP failure rollback', async () => {
  const store = createInMemoryUserStore();
  let capturedOtp = '';
  let failEmailSend = false;

  const verifyMailMock = test.mock.method(
    emailService,
    'sendVerificationEmail',
    async ({ otp }) => {
      if (failEmailSend) {
        throw new Error('Simulated SMTP connection error');
      }
      capturedOtp = otp;
      return { messageId: 'mock-id' };
    }
  );

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  try {
    // 1. Register fails cleanly and deletes user if email delivery fails
    failEmailSend = true;
    const failedRegRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Failed Mail User',
        email: 'smtpfail@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(failedRegRes.status, 502);
    assert.equal(store.users.length, 0);

    // 2. Register normally and test expired OTP
    failEmailSend = false;
    const regRes = await fetch(`${baseUrl}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Expiry User',
        email: 'expiry@example.com',
        password: 'Password123',
      }),
    });
    assert.equal(regRes.status, 201);

    store.users[0].emailVerificationExpiresAt = new Date(Date.now() - 1000);
    const expiredRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'expiry@example.com', otp: capturedOtp }),
    });
    assert.equal(expiredRes.status, 400);

    // 3. Renew expiry and lock out after 5 wrong OTP attempts
    store.users[0].emailVerificationExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const badCode = capturedOtp === '111111' ? '222222' : '111111';

    for (let i = 1; i <= 4; i += 1) {
      const attemptRes = await fetch(`${baseUrl}/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'expiry@example.com', otp: badCode }),
      });
      assert.equal(attemptRes.status, 400);
    }

    const fifthRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'expiry@example.com', otp: badCode }),
    });
    assert.equal(fifthRes.status, 429);
    assert.equal(store.users[0].emailVerificationOtpHash, undefined);

    // Even correct OTP no longer works once invalidated by 5 failed attempts
    const lockedRes = await fetch(`${baseUrl}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'expiry@example.com', otp: capturedOtp }),
    });
    assert.equal(lockedRes.status, 400);
  } finally {
    server.close();
    store.restore();
    verifyMailMock.mock.restore();
  }
});

test('OTP email delivery logging respects NODE_ENV and SMTP readiness', async () => {
  const prevNodeEnv = env.nodeEnv;
  const prevEmailHost = env.emailHost;
  const prevEmailUser = env.emailUser;
  const prevEmailPass = env.emailPass;
  const logs = [];
  const logMock = test.mock.method(console, 'log', (...args) => {
    logs.push(args.join(' '));
  });
  const sendMailMock = test.mock.method(emailService, 'sendMail', async () => ({
    messageId: 'smtp-check',
  }));

  try {
    // Development mode without SMTP logs OTP cleanly in terminal
    env.nodeEnv = 'development';
    env.emailHost = '';
    env.emailUser = '';
    env.emailPass = '';
    await emailService.sendVerificationEmail({
      to: 'dev@example.com',
      fullName: 'Dev User',
      otp: '654321',
      expiresMinutes: 5,
    });
    assert.ok(logs.some((line) => line.includes('654321')));

    // Production mode NEVER logs OTP
    logs.length = 0;
    env.nodeEnv = 'production';
    env.emailHost = 'smtp.example.com';
    env.emailUser = 'user';
    env.emailPass = 'pass';
    await emailService.sendVerificationEmail({
      to: 'prod@example.com',
      fullName: 'Prod User',
      otp: '987654',
      expiresMinutes: 5,
    });
    assert.equal(logs.some((line) => line.includes('987654')), false);
  } finally {
    env.nodeEnv = prevNodeEnv;
    env.emailHost = prevEmailHost;
    env.emailUser = prevEmailUser;
    env.emailPass = prevEmailPass;
    logMock.mock.restore();
    sendMailMock.mock.restore();
  }
});

test('requireRole middleware allows staff role and blocks member role', () => {
  const staffGuard = requireRole('staff');
  let passedError = null;
  let nextCalled = false;

  staffGuard({ user: { role: 'member' } }, {}, (err) => {
    passedError = err;
  });
  assert.equal(passedError.statusCode, 403);
  assert.equal(passedError.code, 'FORBIDDEN');

  staffGuard({ user: { role: 'staff' } }, {}, (err) => {
    nextCalled = !err;
  });
  assert.equal(nextCalled, true);
});

test('Member profile endpoint updates editable fields, enforces validation, and protects read-only fields', async () => {
  const store = createInMemoryUserStore();
  let capturedOtp = '';
  const emailMock = test.mock.method(emailService, 'sendVerificationEmail', async ({ otp }) => {
    capturedOtp = otp;
  });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Register + verify + log in
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Original Member',
        email: 'profile.member@example.com',
        password: 'StrongPassword123',
      }),
    });

    await fetch(`${baseUrl}/api/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'profile.member@example.com',
        otp: capturedOtp,
      }),
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'profile.member@example.com',
        password: 'StrongPassword123',
      }),
    });
    const cookie = extractAuthCookie(loginRes.headers.getSetCookie());
    assert.ok(cookie);

    // 2. Reject invalid phone and unsafe SVG photo payload
    const badPhoneRes = await fetch(`${baseUrl}/api/member/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie.cookiePair,
      },
      body: JSON.stringify({
        fullName: 'Updated Member',
        phone: 'abc',
      }),
    });
    assert.equal(badPhoneRes.status, 400);
    const badPhoneJson = await badPhoneRes.json();
    assert.equal(badPhoneJson.code, 'VALIDATION_ERROR');

    const badPhotoRes = await fetch(`${baseUrl}/api/member/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie.cookiePair,
      },
      body: JSON.stringify({
        fullName: 'Updated Member',
        profilePhoto: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      }),
    });
    assert.equal(badPhotoRes.status, 400);

    // 3. Valid update saves editable fields and ignores read-only overrides (email/role)
    const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const updateRes = await fetch(`${baseUrl}/api/member/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie.cookiePair,
      },
      body: JSON.stringify({
        fullName: 'Updated Member Name',
        phone: '+91 98765 43210',
        profilePhoto: samplePng,
        email: 'hacker@example.com',
        role: 'staff',
      }),
    });
    assert.equal(updateRes.status, 200);
    const updateJson = await updateRes.json();
    assert.equal(updateJson.data.fullName, 'Updated Member Name');
    assert.equal(updateJson.data.phone, '+91 98765 43210');
    assert.equal(updateJson.data.profilePhoto, samplePng);
    assert.equal(updateJson.data.email, 'profile.member@example.com');
    assert.equal(updateJson.data.role, 'member');

    // 4. GET /api/member/profile reflects persisted changes
    const getRes = await fetch(`${baseUrl}/api/member/profile`, {
      headers: { Cookie: cookie.cookiePair },
    });
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.data.fullName, 'Updated Member Name');
    assert.equal(getJson.data.phone, '+91 98765 43210');
    assert.equal(getJson.data.profilePhoto, samplePng);
  } finally {
    server.close();
    emailMock.mock.restore();
    store.restore();
  }
});

test('Production registration email failure logs safely without secrets and configured delivery completes OTP step', async () => {
  const store = createInMemoryUserStore();
  const prevNodeEnv = env.nodeEnv;
  const prevJwtSecret = env.jwtSecret;
  const prevEmailHost = env.emailHost;
  const prevEmailUser = env.emailUser;
  const prevEmailPass = env.emailPass;
  const errorLogs = [];
  const errMock = test.mock.method(console, 'error', (...args) => {
    errorLogs.push(args.join(' '));
  });

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    env.nodeEnv = 'production';
    env.jwtSecret = 'test-prod-jwt-secret';
    env.emailHost = '';
    env.emailUser = '';
    env.emailPass = 'super-secret-smtp-password';

    const failRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Prod Failure User',
        email: 'prodfail@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(failRes.status, 502);
    const failJson = await failRes.json();
    assert.equal(failJson.code, 'EMAIL_DELIVERY_FAILED');
    assert.ok(errorLogs.some((line) => line.includes('Registration verification email failed')));
    assert.equal(errorLogs.some((line) => line.includes('super-secret-smtp-password')), false);
    assert.equal(store.users.length, 0);

    env.emailHost = 'smtp.example.com';
    env.emailUser = 'mailer@example.com';
    env.emailPass = 'super-secret-smtp-password';
    let capturedOtp = '';
    const sendMailMock = test.mock.method(emailService, 'sendMail', async ({ text }) => {
      const match = String(text).match(/\b(\d{6})\b/);
      capturedOtp = match ? match[1] : '';
      return { messageId: 'prod-ok-id' };
    });

    try {
      const okRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Prod Success User',
          email: 'prodok@example.com',
          password: 'StrongPassword123',
        }),
      });
      assert.equal(okRes.status, 201);
      const okJson = await okRes.json();
      assert.equal(okJson.message, 'We have sent a verification code to your email address.');
      assert.equal(okJson.data.deliveryMode, undefined);
      assert.match(capturedOtp, /^\d{6}$/);

      const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'prodok@example.com', otp: capturedOtp }),
      });
      assert.equal(verifyRes.status, 200);
    } finally {
      sendMailMock.mock.restore();
    }
  } finally {
    env.nodeEnv = prevNodeEnv;
    env.jwtSecret = prevJwtSecret;
    env.emailHost = prevEmailHost;
    env.emailUser = prevEmailUser;
    env.emailPass = prevEmailPass;
    errMock.mock.restore();
    server.close();
    store.restore();
  }
});

test('Brevo HTTPS API email delivery handles sender parsing, non-2xx errors, and registration OTP verification', async () => {
  assert.deepEqual(parseFromAddress('Fit Forge <hello@fitforge.in>'), {
    name: 'Fit Forge',
    email: 'hello@fitforge.in',
  });
  assert.deepEqual(parseFromAddress('hello@fitforge.in'), {
    name: 'Fit Forge',
    email: 'hello@fitforge.in',
  });

  const store = createInMemoryUserStore();
  const prevNodeEnv = env.nodeEnv;
  const prevJwtSecret = env.jwtSecret;
  const prevBrevoKey = env.brevoApiKey;
  const prevEmailFrom = env.emailFrom;
  const originalFetch = globalThis.fetch;
  const errorLogs = [];
  const errMock = test.mock.method(console, 'error', (...args) => {
    errorLogs.push(args.join(' '));
  });

  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    env.nodeEnv = 'production';
    env.jwtSecret = 'test-prod-jwt-secret';
    env.brevoApiKey = 'xkeysib-secret-test-value';
    env.emailFrom = 'Fit Forge <noreply@fitforge.test>';

    const readiness = getServiceReadiness();
    assert.equal(readiness.emailProvider, 'brevo_api');
    assert.equal(readiness.smtpConfigured, true);

    // 1. Non-2xx response from Brevo produces BREVO_<status> error, logs safely without key, rolls back user, returns 502
    globalThis.fetch = async (url, init) => {
      if (String(url).startsWith('https://api.brevo.com/v3/smtp/email')) {
        return new Response(JSON.stringify({ message: 'Invalid API key' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(url, init);
    };

    const failRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Brevo Fail User',
        email: 'brevofail@example.com',
        password: 'StrongPassword123',
      }),
    });
    assert.equal(failRes.status, 502);
    const failJson = await failRes.json();
    assert.equal(failJson.code, 'EMAIL_DELIVERY_FAILED');
    assert.ok(errorLogs.some((line) => line.includes('BREVO_401')));
    assert.equal(errorLogs.some((line) => line.includes('xkeysib-secret-test-value')), false);
    assert.equal(store.users.length, 0);

    // 2. Successful 201 response from Brevo delivers OTP cleanly without logging OTP and allows account verification
    let brevoPayload = null;
    let capturedOtp = '';
    const infoLogs = [];
    const logMock = test.mock.method(console, 'log', (...args) => {
      infoLogs.push(args.join(' '));
    });

    globalThis.fetch = async (url, init) => {
      if (String(url).startsWith('https://api.brevo.com/v3/smtp/email')) {
        assert.equal(init.method, 'POST');
        assert.equal(init.headers['api-key'], 'xkeysib-secret-test-value');
        brevoPayload = JSON.parse(init.body);
        const match = String(brevoPayload.textContent).match(/\b(\d{6})\b/);
        capturedOtp = match ? match[1] : '';
        return new Response(JSON.stringify({ messageId: '<brevo-test-msg-id>' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(url, init);
    };

    try {
      const okRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Brevo Member',
          email: 'brevomember@example.com',
          password: 'StrongPassword123',
        }),
      });
      assert.equal(okRes.status, 201);
      const okJson = await okRes.json();
      assert.equal(okJson.message, 'We have sent a verification code to your email address.');
      assert.equal(okJson.data.deliveryMode, undefined);
      assert.deepEqual(brevoPayload.sender, {
        name: 'Fit Forge',
        email: 'noreply@fitforge.test',
      });
      assert.deepEqual(brevoPayload.to, [{ email: 'brevomember@example.com' }]);
      assert.match(capturedOtp, /^\d{6}$/);
      assert.equal(infoLogs.some((line) => line.includes(capturedOtp)), false);

      const verifyRes = await fetch(`${baseUrl}/api/auth/verify-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'brevomember@example.com', otp: capturedOtp }),
      });
      assert.equal(verifyRes.status, 200);
    } finally {
      logMock.mock.restore();
    }
  } finally {
    globalThis.fetch = originalFetch;
    env.nodeEnv = prevNodeEnv;
    env.jwtSecret = prevJwtSecret;
    env.brevoApiKey = prevBrevoKey;
    env.emailFrom = prevEmailFrom;
    errMock.mock.restore();
    server.close();
    store.restore();
  }
});
