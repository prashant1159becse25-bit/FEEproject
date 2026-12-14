const assert = require('node:assert/strict');
const http = require('node:http');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const bcrypt = require('bcryptjs');

const db = require('../src/config/db');
const app = require('../src/server');
const { getJwtSecret, authenticateToken } = require('../src/middleware/auth');
const errorHandler = require('../src/middleware/errorHandler');
const { verifyUpiPin } = require('../src/utils/upiPin');
const { parsePositiveInt, normalizePagination, MAX_PAGE_LIMIT } = require('../src/utils/pagination');
const { executePayment } = require('../src/services/paymentService');
const { createSplit } = require('../src/controllers/splitController');
const { getTransactions } = require('../src/controllers/transactionController');
const { getNotifications } = require('../src/controllers/notificationController');
const { login } = require('../src/controllers/authController');

function requestApp(method, reqPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      const req = http.request(
        { hostname: '127.0.0.1', port, path: reqPath, method, headers },
        (res) => {
          let raw = '';
          res.on('data', (chunk) => {
            raw += chunk;
          });
          res.on('end', () => {
            server.close();
            try {
              resolve({ status: res.statusCode, body: JSON.parse(raw) });
            } catch {
              resolve({ status: res.statusCode, body: raw });
            }
          });
        }
      );
      req.on('error', (err) => {
        server.close();
        reject(err);
      });
      req.end();
    });
  });
}

async function run() {
  console.log('====================================================');
  console.log('🔐 SECURITY HARDENING & REGRESSION TEST SUITE');
  console.log('====================================================');

  const originalPoolQuery = db.pool.query;
  const originalGetConnection = db.pool.getConnection;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;

  try {
    // ----------------------------------------------------
    // 1. JWT_SECRET enforcement & startup fail-safe
    // ----------------------------------------------------
    process.env.JWT_SECRET = 'test_strong_jwt_secret_for_audit_12345';
    assert.equal(getJwtSecret(), 'test_strong_jwt_secret_for_audit_12345');

    delete process.env.JWT_SECRET;
    assert.throws(() => getJwtSecret(), /JWT_SECRET environment variable must be configured/);

    process.env.JWT_SECRET = 'short';
    assert.throws(() => getJwtSecret(), /minimum 16 characters/);

    process.env.JWT_SECRET = 'replace_with_a_strong_random_jwt_secret';
    assert.throws(() => getJwtSecret(), /JWT_SECRET environment variable must be configured/);

    // Spawn server.js with empty JWT_SECRET to prove startup fails safely before listening
    const failStartup = spawnSync(process.execPath, [path.join(__dirname, '../src/server.js')], {
      env: { ...process.env, JWT_SECRET: '' },
      encoding: 'utf8',
      timeout: 5000
    });
    assert.notEqual(failStartup.status, 0, 'Backend startup must exit non-zero when JWT_SECRET is missing');
    assert.match(failStartup.stderr + failStartup.stdout, /JWT_SECRET environment variable must be configured/);

    // Verify login + authenticateToken round-trip using configured secret
    process.env.JWT_SECRET = 'test_strong_jwt_secret_for_audit_12345';
    const passwordHash = await bcrypt.hash('Demo@1234', 4);
    db.pool.query = async (sql) => {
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
          account_number: '50100412345678'
        }], []];
      }
      return [[{
        user_id: 1,
        name: 'Prince Sharma',
        email: 'prince@smartpay.demo',
        phone: '9876543210',
        upi_id: 'prince@smartpay',
        role: 'user',
        profile_image: null
      }], []];
    };

    let loginBody = null;
    await login(
      { body: { identifier: 'prince@smartpay', password: 'Demo@1234' } },
      { status() { return this; }, json(p) { loginBody = p; return this; } },
      (err) => { throw err; }
    );
    assert.equal(loginBody.success, true);
    assert.ok(loginBody.data.token);

    let authNextCalled = false;
    const authReq = { headers: { authorization: `Bearer ${loginBody.data.token}` } };
    await authenticateToken(
      authReq,
      { status() { return this; }, json() { return this; } },
      () => { authNextCalled = true; }
    );
    assert.equal(authNextCalled, true);
    assert.equal(authReq.user.upi_id, 'prince@smartpay');
    console.log('  ✅ PASS: JWT_SECRET required on startup and valid login/token flow preserved');

    // ----------------------------------------------------
    // 2. UPI PIN strict verification (no password fallback)
    // ----------------------------------------------------
    const pinHash = await bcrypt.hash('1234', 4);
    assert.equal(await verifyUpiPin('1234', pinHash), true);
    assert.equal(await verifyUpiPin('Demo@1234', pinHash), false);
    assert.equal(await verifyUpiPin('Demo@1234', pinHash, passwordHash), false);
    assert.equal(await verifyUpiPin('1234', null), false);
    assert.equal(await verifyUpiPin('1234', '1234'), false);

    db.pool.getConnection = async () => ({
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      query: async (sql) => {
        if (sql.includes('FROM bank_accounts') && sql.includes('is_primary = TRUE') && !sql.includes('FOR UPDATE')) {
          return [[{ account_id: sql.includes('WHERE user_id = ?') ? 1 : 2 }], []];
        }
        if (sql.includes('FROM users WHERE')) {
          return [[{ user_id: 2, name: 'Peer User', upi_id: 'peer@smartpay', email: 'peer@example.com', phone: '9876543211' }], []];
        }
        if (sql.includes('FROM bank_accounts b') && sql.includes('FOR UPDATE')) {
          return [[
            { account_id: 1, user_id: 1, balance: 25000, bank_name: 'HDFC', account_number: '50100111222333', upi_pin: pinHash },
            { account_id: 2, user_id: 2, balance: 15000, bank_name: 'SBI', account_number: '50100444555666', upi_pin: pinHash }
          ], []];
        }
        return [[{ insertId: 1 }], []];
      }
    });

    let paymentPinErr = null;
    try {
      await executePayment({
        senderId: 1,
        receiverIdentifier: 'peer@smartpay',
        amount: 100,
        category: 'Food',
        pin: 'Demo@1234'
      });
    } catch (err) {
      paymentPinErr = err;
    }
    assert.ok(paymentPinErr);
    assert.equal(paymentPinErr.status, 400, 'Login password used as UPI PIN must fail with HTTP 400 (not succeed or return 401)');

    let splitPinStatus = null;
    await createSplit(
      { user: { user_id: 1 }, body: { title: 'Test', total_amount: 100, member_ids: [2], pin: 'Demo@1234' } },
      { status(s) { splitPinStatus = s; return this; }, json() { return this; } },
      (err) => { throw err; }
    );
    assert.equal(splitPinStatus, 400, 'Split bill creation must reject login password as PIN with HTTP 400');
    console.log('  ✅ PASS: Dedicated UPI PIN verification rejects login password fallback with HTTP 400');

    // ----------------------------------------------------
    // 3. Pagination & Limit sanitization
    // ----------------------------------------------------
    assert.deepEqual(normalizePagination('abc', '-5'), { page: 1, limit: 20, offset: 0 });
    assert.deepEqual(normalizePagination('-1', '0'), { page: 1, limit: 20, offset: 0 });
    assert.deepEqual(normalizePagination('2', '15'), { page: 2, limit: 15, offset: 15 });
    assert.deepEqual(normalizePagination('1', '500'), { page: 1, limit: MAX_PAGE_LIMIT, offset: 0 });
    assert.equal(parsePositiveInt('abc', 30, MAX_PAGE_LIMIT), 30);
    assert.equal(parsePositiveInt('-5', 30, MAX_PAGE_LIMIT), 30);
    assert.equal(parsePositiveInt('0', 30, MAX_PAGE_LIMIT), 30);

    const capturedTxnSqlParams = [];
    const capturedNotifSqlParams = [];
    db.pool.query = async (sql, params) => {
      if (sql.includes('FROM transactions t') && sql.includes('LIMIT ? OFFSET ?')) {
        capturedTxnSqlParams.push(params);
        return [[], []];
      }
      if (sql.includes('SELECT COUNT(*) AS total')) {
        return [[{ total: 0 }], []];
      }
      if (sql.includes('FROM notifications WHERE user_id = ?') && sql.includes('LIMIT ?')) {
        capturedNotifSqlParams.push(params);
        return [[], []];
      }
      if (sql.includes('unread_count')) {
        return [[{ unread_count: 0 }], []];
      }
      return [[], []];
    };

    for (const q of [
      { page: 'abc', limit: 'abc' },
      { page: '-1', limit: '-5' },
      { page: '0', limit: '0' },
      { page: '2', limit: '15' }
    ]) {
      let txnRes = null;
      await getTransactions(
        { user: { user_id: 1 }, query: q },
        { status() { return this; }, json(p) { txnRes = p; return this; } },
        (err) => { throw err; }
      );
      assert.equal(txnRes.success, true);
      assert.ok(Number.isInteger(txnRes.data.pagination.page) && txnRes.data.pagination.page >= 1);
      assert.ok(Number.isInteger(txnRes.data.pagination.limit) && txnRes.data.pagination.limit >= 1);

      let notifRes = null;
      await getNotifications(
        { user: { user_id: 1 }, query: q },
        { status() { return this; }, json(p) { notifRes = p; return this; } },
        (err) => { throw err; }
      );
      assert.equal(notifRes.success, true);
    }

    for (const p of capturedTxnSqlParams) {
      const limitArg = p[p.length - 2];
      const offsetArg = p[p.length - 1];
      assert.ok(Number.isInteger(limitArg) && limitArg >= 1 && limitArg <= MAX_PAGE_LIMIT);
      assert.ok(Number.isInteger(offsetArg) && offsetArg >= 0);
    }
    for (const p of capturedNotifSqlParams) {
      const limitArg = p[p.length - 1];
      assert.ok(Number.isInteger(limitArg) && limitArg >= 1 && limitArg <= MAX_PAGE_LIMIT);
    }
    console.log('  ✅ PASS: Pagination/limit validation prevents NaN, <=0, and uncapped SQL values');

    // ----------------------------------------------------
    // 4. Production error sanitization & health-check redaction
    // ----------------------------------------------------
    process.env.NODE_ENV = 'production';

    let prod500Status = null;
    let prod500Body = null;
    const rawSqlErr = new Error("ER_ACCESS_DENIED_ERROR SELECT * FROM users at C:\\SmartPay!!\\secret.js");
    errorHandler(
      rawSqlErr,
      {},
      {
        status(code) { prod500Status = code; return this; },
        json(payload) { prod500Body = payload; return this; }
      },
      () => {}
    );
    assert.equal(prod500Status, 500);
    assert.equal(prod500Body.message, 'Internal server error occurred.');
    assert.equal(prod500Body.details, undefined);
    assert.ok(!JSON.stringify(prod500Body).includes('ER_ACCESS_DENIED_ERROR'));
    assert.ok(!JSON.stringify(prod500Body).includes('SmartPay!!'));

    // Preserve intentional 4xx errors in production
    let prod400Status = null;
    let prod400Body = null;
    const clientErr = Object.assign(new Error('Incorrect UPI PIN.'), { status: 400 });
    errorHandler(
      clientErr,
      {},
      {
        status(code) { prod400Status = code; return this; },
        json(payload) { prod400Body = payload; return this; }
      },
      () => {}
    );
    assert.equal(prod400Status, 400);
    assert.equal(prod400Body.message, 'Incorrect UPI PIN.');
    assert.equal(prod400Body.details, undefined);

    // Health check failure must not expose raw MySQL error text
    db.pool.query = async () => {
      throw new Error('connect ECONNREFUSED 127.0.0.1:3306');
    };
    const healthFail = await requestApp('GET', '/api/health');
    assert.equal(healthFail.status, 503);
    assert.equal(healthFail.body.status, 'DOWN');
    assert.equal(healthFail.body.message, 'Service temporarily unavailable.');
    assert.equal(healthFail.body.error, undefined);
    assert.ok(!JSON.stringify(healthFail.body).includes('ECONNREFUSED'));
    console.log('  ✅ PASS: Production 500 & health-check failures redact internals while preserving 4xx errors');

    console.log('====================================================');
    console.log('🎉 ALL SECURITY HARDENING CHECKS PASSED');
    console.log('====================================================');
  } finally {
    db.pool.query = originalPoolQuery;
    db.pool.getConnection = originalGetConnection;
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
  }
}

run().catch((err) => {
  console.error('❌ Security test failed:', err);
  process.exit(1);
});
