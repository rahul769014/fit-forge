import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../app.js';
import { env, getAllowedOrigins } from '../config/env.js';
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
