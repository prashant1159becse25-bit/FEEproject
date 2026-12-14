const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const bcrypt = require('bcryptjs');

const db = require('../src/config/db');
const app = require('../src/server');
const {
  RATE_LIMIT_WINDOW_MS,
  AUTH_RATE_LIMIT_MAX,
  DEFAULT_API_RATE_LIMIT_MAX,
  MAX_API_RATE_LIMIT_CAP,
  parseApiRateLimitMax,
  createAuthLimiter,
  createGeneralApiLimiter
} = require('../src/middleware/rateLimiters');

function sendRequest(serverOrApp, method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const server = serverOrApp.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const payload = body ? JSON.stringify(body) : null;
      const reqHeaders = { 'Content-Type': 'application/json', ...headers };
      if (payload) {
        reqHeaders['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = http.request(
        { hostname: '127.0.0.1', port, path: reqPath, method, headers: reqHeaders },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => {
            raw += chunk;
          });
          res.on('end', () => {
            server.close();
            try {
              resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw) });
            } catch {
              resolve({ status: res.statusCode, headers: res.headers, body: raw });
            }
          });
        }
      );
      req.on('error', (err) => {
        server.close();
        reject(err);
      });
      if (payload) req.write(payload);
      req.end();
    });
  });
}

async function run() {
  console.log('====================================================');
  console.log('🛡️  TWO-TIER RATE LIMITER REGRESSION TESTS');
  console.log('====================================================');

  const originalPoolQuery = db.pool.query;
  const originalGetConnection = db.pool.getConnection;
  const originalEnvRateMax = process.env.API_RATE_LIMIT_MAX;

  try {
    // ----------------------------------------------------
    // 1. Validate API_RATE_LIMIT_MAX environment parsing
    // ----------------------------------------------------
    assert.equal(parseApiRateLimitMax(undefined), DEFAULT_API_RATE_LIMIT_MAX);
    assert.equal(parseApiRateLimitMax(''), DEFAULT_API_RATE_LIMIT_MAX);
    assert.equal(parseApiRateLimitMax('abc'), DEFAULT_API_RATE_LIMIT_MAX);
    assert.equal(parseApiRateLimitMax('-10'), DEFAULT_API_RATE_LIMIT_MAX);
    assert.equal(parseApiRateLimitMax('0'), DEFAULT_API_RATE_LIMIT_MAX);
    assert.equal(parseApiRateLimitMax('12.5'), DEFAULT_API_RATE_LIMIT_MAX);
    assert.equal(parseApiRateLimitMax('600'), 600);
    assert.equal(parseApiRateLimitMax('50000'), MAX_API_RATE_LIMIT_CAP);
    assert.equal(RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);
    assert.equal(AUTH_RATE_LIMIT_MAX, 20);
    console.log('  ✅ PASS: API_RATE_LIMIT_MAX environment validation and defaults verified');

    // ----------------------------------------------------
    // 2. Build isolated two-tier test server with low bounds (auth max=3, general max=3)
    // ----------------------------------------------------
    process.env.API_RATE_LIMIT_MAX = '3';
    const testApp = express();
    testApp.use(express.json());
    testApp.get('/api/health', (_req, res) => res.json({ success: true, status: 'UP' }));
    const testGeneralLimiter = createGeneralApiLimiter();
    testApp.use('/api', testGeneralLimiter);

    const testAuthLimiter = createAuthLimiter({ max: 3 });
    testApp.post('/api/auth/login', testAuthLimiter, (req, res) => {
      if (req.body?.triggerError) return res.status(500).json({ success: false, message: 'Server err' });
      if (!req.body?.password) return res.status(400).json({ success: false, message: 'Bad request' });
      if (req.body.password === 'correct') return res.status(200).json({ success: true, message: 'OK' });
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    });
    testApp.post('/api/auth/register', testAuthLimiter, (req, res) => {
      if (req.body?.ok) return res.status(201).json({ success: true, message: 'Created' });
      return res.status(409).json({ success: false, message: 'Duplicate' });
    });
    testApp.get('/api/auth/me', (_req, res) => res.json({ success: true, user: 'demo' }));
    testApp.get('/api/transactions', (_req, res) => res.json({ success: true, data: [] }));

    // 2a. Successful logins & registrations must NOT consume failed-attempt quota or general API quota
    for (let i = 0; i < 6; i++) {
      const okLogin = await sendRequest(testApp, 'POST', '/api/auth/login', { password: 'correct' });
      assert.equal(okLogin.status, 200);
      assert.equal(okLogin.headers['x-ratelimit-limit'], undefined, 'Legacy headers must be disabled');
      assert.equal(okLogin.headers['ratelimit-limit'], '3');

      const okReg = await sendRequest(testApp, 'POST', '/api/auth/register', { ok: true });
      assert.equal(okReg.status, 201);
    }
    console.log('  ✅ PASS: Successful login & register calls do not consume failed-attempt quota');

    // 2b. General API traffic remains intact after 12 auth requests (auth did NOT consume general API quota)
    //     and general API traffic gets rate-limited after max=3 (including GET /api/auth/me)
    const txn1 = await sendRequest(testApp, 'GET', '/api/transactions');
    const me1 = await sendRequest(testApp, 'GET', '/api/auth/me');
    const txn2 = await sendRequest(testApp, 'GET', '/api/transactions');
    assert.equal(txn1.status, 200);
    assert.equal(me1.status, 200);
    assert.equal(txn2.status, 200);

    const txnBlocked = await sendRequest(testApp, 'GET', '/api/transactions');
    assert.equal(txnBlocked.status, 429);
    assert.equal(txnBlocked.body.success, false);
    assert.match(txnBlocked.body.message, /Too many requests from this IP/i);

    const meBlocked = await sendRequest(testApp, 'GET', '/api/auth/me');
    assert.equal(meBlocked.status, 429, '/api/auth/me must still be protected by general API limiter');
    console.log('  ✅ PASS: Auth traffic does not exhaust general limiter; general & /auth/me traffic remain rate-limited');

    // 2c. GET /api/health remains exempt even when general API limiter is exhausted
    for (let i = 0; i < 5; i++) {
      const healthRes = await sendRequest(testApp, 'GET', '/api/health');
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.body.status, 'UP');
    }
    console.log('  ✅ PASS: GET /api/health is exempt from general rate limiting');

    // 2d. Exhausted general API limiter must NOT block POST /api/auth/login;
    //     failed attempts (401, 400 malformed, 500 error) MUST consume quota -> 429
    const loginStillWorks = await sendRequest(testApp, 'POST', '/api/auth/login', { password: 'correct' });
    assert.equal(loginStillWorks.status, 200, 'General API exhaustion must not lock out login');

    const fail1 = await sendRequest(testApp, 'POST', '/api/auth/login', { password: 'wrong' }); // 401 -> hit 1
    const fail2 = await sendRequest(testApp, 'POST', '/api/auth/login', {}); // 400 malformed -> hit 2
    const fail3 = await sendRequest(testApp, 'POST', '/api/auth/login', { triggerError: true }); // 500 -> hit 3
    assert.equal(fail1.status, 401);
    assert.equal(fail2.status, 400);
    assert.equal(fail3.status, 500);

    const authBlocked = await sendRequest(testApp, 'POST', '/api/auth/login', { password: 'wrong' });
    assert.equal(authBlocked.status, 429);
    assert.equal(authBlocked.body.success, false);
    assert.match(authBlocked.body.message, /Too many failed authentication attempts/i);

    // Spoofed X-Forwarded-For must NOT bypass rate limiter when trust proxy is disabled
    const spoofedAttempt = await sendRequest(
      testApp,
      'POST',
      '/api/auth/login',
      { password: 'wrong' },
      { 'X-Forwarded-For': '203.0.113.99' }
    );
    assert.equal(spoofedAttempt.status, 429, 'Spoofed X-Forwarded-For must not bypass IP rate limit');
    console.log('  ✅ PASS: Failed/malformed/500 auth requests hit 429 and resist X-Forwarded-For spoofing');

    // ----------------------------------------------------
    // 3. Verify real SmartPay Express app (`backend/src/server.js`) wiring & existing auth behavior
    // ----------------------------------------------------
    const passwordHash = await bcrypt.hash('Demo@1234', 4);
    const pinHash = await bcrypt.hash('1234', 4);

    db.pool.query = async (sql) => {
      if (sql.includes('SELECT 1 as is_alive')) {
        return [[{ is_alive: 1, server_time: '2026-12-12 16:55:00' }], []];
      }
      if (sql.includes('LEFT JOIN bank_accounts')) {
        return [[{
          user_id: 1,
          name: 'Prince Sharma',
          email: 'prince@smartpay.demo',
          phone: '9876543210',
          upi_id: 'prince@smartpay',
          password_hash: passwordHash,
          profile_image: null,
          role: 'user',
          balance: '25000.00',
          bank_name: 'HDFC Bank',
          account_number: '50100412345678',
          ifsc_code: 'HDFC0000240',
          account_id: 1
        }], []];
      }
      if (sql.includes('SELECT user_id, name, email, phone, upi_id, role, profile_image FROM users')) {
        return [[{
          user_id: 1,
          name: 'Prince Sharma',
          email: 'prince@smartpay.demo',
          phone: '9876543210',
          upi_id: 'prince@smartpay',
          role: 'user',
          profile_image: null
        }], []];
      }
      if (sql.includes('FROM notifications')) {
        return [[], []];
      }
      if (sql.includes('unread_count')) {
        return [[{ unread_count: 0 }], []];
      }
      return [[], []];
    };

    db.pool.getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      query: async (sql) => {
        if (sql.includes('SELECT email, phone, upi_id FROM users')) {
          return [[], []];
        }
        if (sql.includes('INSERT INTO users')) {
          return [{ insertId: 99 }, []];
        }
        return [[{ affectedRows: 1, insertId: 1 }], []];
      }
    });

    // Real app: trust proxy must remain falsy
    assert.equal(Boolean(app.get('trust proxy')), false, 'trust proxy must remain disabled by default');

    // Real app: valid login returns 200 with JWT and authLimiter limit header 20
    const realLogin = await sendRequest(app, 'POST', '/api/auth/login', {
      identifier: 'prince@smartpay',
      password: 'Demo@1234'
    });
    assert.equal(realLogin.status, 200);
    assert.equal(realLogin.headers['ratelimit-limit'], '20');
    assert.ok(realLogin.body.data.token);

    // Real app: valid registration returns 201 and does not count against failed limit
    const realRegister = await sendRequest(app, 'POST', '/api/auth/register', {
      name: 'Rate Limit Tester',
      email: 'rl_tester@example.com',
      phone: '9876540000',
      upi_id: 'rl_tester@smartpay',
      password: 'Demo@1234'
    });
    assert.equal(realRegister.status, 201);

    // Real app: authenticated /api/auth/me and /api/notifications carry general limit header 1200
    const realMe = await sendRequest(app, 'GET', '/api/auth/me', null, {
      Authorization: `Bearer ${realLogin.body.data.token}`
    });
    assert.equal(realMe.status, 200);
    assert.equal(realMe.headers['ratelimit-limit'], '1200');

    // Real app: GET /api/health skips general limiter (no ratelimit-limit header)
    const realHealth = await sendRequest(app, 'GET', '/api/health');
    assert.equal(realHealth.status, 200);
    assert.equal(realHealth.headers['ratelimit-limit'], undefined);

    // Real app: 20 failed logins hit limit; 21st returns 429
    for (let i = 1; i <= 20; i++) {
      const badLogin = await sendRequest(app, 'POST', '/api/auth/login', {
        identifier: 'prince@smartpay',
        password: 'WrongPassword!'
      });
      assert.equal(badLogin.status, 401, `Failed login #${i} should return 401`);
    }
    const lockedLogin = await sendRequest(app, 'POST', '/api/auth/login', {
      identifier: 'prince@smartpay',
      password: 'WrongPassword!'
    });
    assert.equal(lockedLogin.status, 429, '21st failed login on real app must return 429');

    // Real app: general API route still responds 200 when authLimiter is locked
    const notifStillOk = await sendRequest(app, 'GET', '/api/notifications?limit=1', null, {
      Authorization: `Bearer ${realLogin.body.data.token}`
    });
    assert.equal(notifStillOk.status, 200, 'Auth lockout must not block general API traffic');

    // Sanity check unused pinHash reference stays clean
    assert.ok(pinHash.length > 0);
    console.log('  ✅ PASS: Real Express app wiring (20 auth / 1200 general / exempt health / lockout separation) verified');

    console.log('====================================================');
    console.log('🎉 ALL RATE LIMITING REGRESSION TESTS PASSED');
    console.log('====================================================');
  } finally {
    db.pool.query = originalPoolQuery;
    db.pool.getConnection = originalGetConnection;
    if (originalEnvRateMax === undefined) {
      delete process.env.API_RATE_LIMIT_MAX;
    } else {
      process.env.API_RATE_LIMIT_MAX = originalEnvRateMax;
    }
  }
}

run().catch((err) => {
  console.error('❌ Rate limit test failed:', err);
  process.exit(1);
});
