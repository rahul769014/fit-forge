import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';
import { env, getAllowedOrigins } from '../config/env.js';
import emailService from '../services/email.service.js';
import { getAuthCookieOptions, getClearAuthCookieOptions } from '../utils/tokens.js';

test('GET /api/health returns 200 and service status', async () => {
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.service, 'fit-forge-api');
    assert.ok(body.timestamp);
  } finally {
    server.close();
  }
});

test('Unknown route returns 404 JSON error', async () => {
  const server = app.listen(0);
  const { port } = server.address();

  try {
    const response = await fetch(`http://127.0.0.1:${port}/api/unknown-route`);
    const body = await response.json();

    assert.equal(response.status, 404);
    assert.equal(body.success, false);
  } finally {
    server.close();
  }
});

test('Production cookie options, trust proxy, and FRONTEND_URL CORS origins work as expected', async () => {
  const prevNodeEnv = env.nodeEnv;
  const prevFrontendUrl = env.frontendUrl;

  try {
    env.nodeEnv = 'development';
    const devOpts = getAuthCookieOptions(false);
    assert.equal(devOpts.secure, false);
    assert.equal(devOpts.sameSite, 'lax');
    assert.equal(devOpts.httpOnly, true);

    env.nodeEnv = 'production';
    const prodOpts = getAuthCookieOptions(true);
    const prodClearOpts = getClearAuthCookieOptions();
    assert.equal(prodOpts.secure, true);
    assert.equal(prodOpts.sameSite, 'none');
    assert.equal(prodClearOpts.secure, true);
    assert.equal(prodClearOpts.sameSite, 'none');
    assert.ok(prodOpts.maxAge > 0);

    env.frontendUrl = 'https://fitforge.vercel.app/';
    const origins = getAllowedOrigins();
    assert.ok(origins.includes('https://fitforge.vercel.app'));
  } finally {
    env.nodeEnv = prevNodeEnv;
    env.frontendUrl = prevFrontendUrl;
  }
});

test('GET /api/health includes commit and redacted email diagnostics without exposing secrets', async () => {
  const prevNodeEnv = env.nodeEnv;
  const prevBrevoKey = env.brevoApiKey;
  const prevEmailHost = env.emailHost;
  const prevEmailPort = env.emailPort;
  const prevEmailUser = env.emailUser;
  const prevEmailPass = env.emailPass;
  const prevEmailFrom = env.emailFrom;
  const prevEnvEmailFrom = process.env.EMAIL_FROM;
  const prevRenderCommit = process.env.RENDER_GIT_COMMIT;
  const originalFetch = globalThis.fetch;
  const errMock = test.mock.method(console, 'error', () => {});

  const server = app.listen(0);
  const { port } = server.address();

  try {
    process.env.RENDER_GIT_COMMIT = 'cdbdc5648c4153ddf115b201cdd05564c2f7afc1';
    process.env.EMAIL_FROM = 'Fit Forge <rahul769014@gmail.com>';
    env.nodeEnv = 'production';
    env.brevoApiKey = 'xkeysib-supersecretkey-99999';
    env.emailFrom = 'Fit Forge <rahul769014@gmail.com>';
    env.emailHost = '';
    env.emailUser = '';
    env.emailPass = 'smtp-pass-secret';

    const longPadding = 'x'.repeat(350);
    globalThis.fetch = async (url, init) => {
      if (String(url).startsWith('https://api.brevo.com/v3/smtp/email')) {
        return new Response(
          JSON.stringify({
            message: `Key xkeysib-supersecretkey-99999 failed with smtp-pass-secret for user@example.com code 123456 ${longPadding}`,
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      return originalFetch(url, init);
    };

    await assert.rejects(
      emailService.sendMail({
        to: 'user@example.com',
        subject: 'Health Diagnostics Test',
        text: 'Code 123456',
      })
    );

    const errHealthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(errHealthRes.status, 200);
    const errHealth = await errHealthRes.json();

    assert.equal(errHealth.commit, 'cdbdc56');
    assert.equal(errHealth.email.provider, 'brevo_api');
    assert.equal(errHealth.email.brevoApiKeySet, true);
    assert.equal(errHealth.email.smtpConfigured, false);
    assert.equal(errHealth.email.smtpHost, null);
    assert.equal(errHealth.email.smtpPort, null);
    assert.equal(errHealth.email.emailFromSet, true);
    assert.equal(errHealth.email.sender, 'ra***@gmail.com');
    assert.ok(errHealth.email.lastError);
    assert.equal(errHealth.email.lastError.code, 'BREVO_401');
    assert.ok(errHealth.email.lastError.message.length <= 300);
    assert.equal(errHealth.email.lastError.message.includes('xkeysib-'), false);
    assert.equal(errHealth.email.lastError.message.includes('smtp-pass-secret'), false);
    assert.equal(errHealth.email.lastError.message.includes('user@example.com'), false);
    assert.equal(errHealth.email.lastError.message.includes('123456'), false);
    assert.ok(errHealth.email.lastError.message.includes('[redacted]'));
    assert.ok(errHealth.email.lastError.message.includes('[email]'));
    assert.ok(errHealth.email.lastError.message.includes('[code]'));

    globalThis.fetch = async (url, init) => {
      if (String(url).startsWith('https://api.brevo.com/v3/smtp/email')) {
        return new Response(JSON.stringify({ messageId: 'ok-msg-id' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(url, init);
    };

    await emailService.sendMail({
      to: 'user@example.com',
      subject: 'Health Diagnostics Success',
      text: 'Success',
    });

    const okHealthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    const okHealth = await okHealthRes.json();
    assert.ok(okHealth.email.lastSuccessAt);
  } finally {
    globalThis.fetch = originalFetch;
    errMock.mock.restore();
    env.nodeEnv = prevNodeEnv;
    env.brevoApiKey = prevBrevoKey;
    env.emailHost = prevEmailHost;
    env.emailPort = prevEmailPort;
    env.emailUser = prevEmailUser;
    env.emailPass = prevEmailPass;
    env.emailFrom = prevEmailFrom;
    if (prevEnvEmailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevEnvEmailFrom;
    if (prevRenderCommit === undefined) delete process.env.RENDER_GIT_COMMIT;
    else process.env.RENDER_GIT_COMMIT = prevRenderCommit;
    server.close();
  }
});
