const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const db = require('../src/config/db');
const { maskAccountNumber } = require('../src/utils/masking');
const { allocateSplitShares } = require('../src/utils/splitAllocation');

async function run() {
  console.log('====================================================');
  console.log('🛡️  SAFE NON-DESTRUCTIVE BACKEND AUDIT REGRESSION TESTS');
  console.log('====================================================');

  const rawAccountNumber = '50100412347890';
  const pinHash = await bcrypt.hash('1234', 4);
  const passwordHash = await bcrypt.hash('Demo@1234', 4);

  // Save originals so pool is never permanently mutated
  const originalPoolQuery = db.pool.query;
  const originalGetConnection = db.pool.getConnection;

  try {
    // 1. Masking utility checks
    assert.equal(maskAccountNumber(rawAccountNumber), '•••• •••• 7890');
    assert.equal(maskAccountNumber(''), '••••');
    console.log('  ✅ PASS: maskAccountNumber formats consistently as •••• •••• XXXX');

    // Mock transactional connection for paymentService & splitController wrong-PIN tests
    const mockConn = {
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
          // Return both account 1 and account 2 cleanly on subsequent calls
          return [[
            {
              account_id: 1,
              user_id: 1,
              balance: 25000,
              bank_name: 'HDFC Bank',
              account_number: rawAccountNumber,
              upi_pin: pinHash,
              password_hash: passwordHash
            },
            {
              account_id: 2,
              user_id: 2,
              balance: 18500,
              bank_name: 'SBI',
              account_number: '50100999881122',
              upi_pin: pinHash,
              password_hash: passwordHash
            }
          ], []];
        }
        return [[{ insertId: 1 }], []];
      }
    };

    db.pool.getConnection = async () => mockConn;

    const { executePayment } = require('../src/services/paymentService');
    let paymentError = null;
    try {
      await executePayment({
        senderId: 1,
        receiverIdentifier: 'peer@smartpay',
        amount: 100,
        category: 'Food',
        pin: '9999'
      });
    } catch (err) {
      paymentError = err;
    }
    assert.ok(paymentError, 'Wrong UPI PIN must reject payment');
    assert.equal(paymentError.status, 400, 'Wrong UPI PIN in paymentService must return HTTP 400 (never 401)');
    console.log('  ✅ PASS: paymentService rejects incorrect UPI PIN with HTTP 400 (no forced logout)');

    // 2. splitController.createSplit wrong-PIN status test
    const { createSplit } = require('../src/controllers/splitController');
    let splitResStatus = null;
    let splitResBody = null;
    await createSplit(
      {
        user: { user_id: 1 },
        body: { title: 'Test Split', total_amount: 300, member_ids: [2], pin: '9999' }
      },
      {
        status(code) {
          splitResStatus = code;
          return this;
        },
        json(payload) {
          splitResBody = payload;
          return this;
        }
      },
      (err) => {
        throw err;
      }
    );
    assert.equal(splitResStatus, 400, 'Wrong UPI PIN in splitController must return HTTP 400 (never 401)');
    assert.equal(splitResBody.success, false);
    console.log('  ✅ PASS: splitController rejects incorrect UPI PIN with HTTP 400 (no forced logout)');

    // 3. adminController.getAllUsers masking test
    db.pool.query = async () => [[
      {
        user_id: 1,
        name: 'Prince Sharma',
        email: 'prince@example.com',
        phone: '9876543210',
        upi_id: 'prince@smartpay',
        role: 'user',
        bank_name: 'HDFC Bank',
        account_number: rawAccountNumber,
        balance: '25000.00',
        sent_txns: 3,
        received_txns: 2
      }
    ], []];

    const { getAllUsers } = require('../src/controllers/adminController');
    let adminBody = null;
    await getAllUsers(
      { user: { user_id: 6, role: 'admin' } },
      {
        status() { return this; },
        json(payload) { adminBody = payload; return this; }
      },
      (err) => { throw err; }
    );
    assert.equal(adminBody.data[0].account_number, '•••• •••• 7890');
    assert.equal(adminBody.data[0].masked_account_number, '•••• •••• 7890');
    assert.ok(!JSON.stringify(adminBody).includes(rawAccountNumber), 'Admin API must never expose full account number');
    console.log('  ✅ PASS: adminController.getAllUsers masks bank account numbers (•••• •••• 7890)');

    // 4. authController.login & authController.getMe masking test
    db.pool.query = async () => [[
      {
        user_id: 1,
        name: 'Prince Sharma',
        email: 'prince@example.com',
        phone: '9876543210',
        upi_id: 'prince@smartpay',
        password_hash: passwordHash,
        profile_image: null,
        role: 'user',
        account_id: 1,
        balance: '25000.00',
        bank_name: 'HDFC Bank',
        account_number: rawAccountNumber,
        ifsc_code: 'HDFC0000240',
        created_at: new Date()
      }
    ], []];

    const { login, getMe } = require('../src/controllers/authController');
    let loginBody = null;
    await login(
      { body: { identifier: 'prince@smartpay', password: 'Demo@1234' } },
      {
        status() { return this; },
        json(payload) { loginBody = payload; return this; }
      },
      (err) => { throw err; }
    );
    assert.equal(loginBody.data.user.account_number, '•••• •••• 7890');
    assert.equal(loginBody.data.user.masked_account_number, '•••• •••• 7890');
    assert.ok(!JSON.stringify(loginBody).includes(rawAccountNumber), 'Login response must never expose full account number');

    let meBody = null;
    await getMe(
      { user: { user_id: 1 } },
      {
        status() { return this; },
        json(payload) { meBody = payload; return this; }
      },
      (err) => { throw err; }
    );
    assert.equal(meBody.data.account.account_number, '•••• •••• 7890');
    assert.equal(meBody.data.account.masked_account_number, '•••• •••• 7890');
    assert.ok(!JSON.stringify(meBody).includes(rawAccountNumber), '/auth/me response must never expose full account number');
    console.log('  ✅ PASS: authController.login & getMe mask bank account numbers (•••• •••• 7890)');

    // 5. Split Bill rounding reconciliation checks (zero remainder loss)
    const threeWay = allocateSplitShares(100, 3);
    assert.equal(threeWay.creatorShare, 33.34);
    assert.deepEqual(threeWay.friendShares, [33.33, 33.33]);
    assert.equal(threeWay.allocatedTotal, 100);
    assert.equal(threeWay.remainderAmount, 0.01);

    const sixWay = allocateSplitShares(100, 6);
    assert.deepEqual(sixWay.shares, [16.67, 16.67, 16.67, 16.67, 16.66, 16.66]);
    assert.equal(sixWay.allocatedTotal, 100);
    console.log('  ✅ PASS: allocateSplitShares reconciles uneven totals cleanly (100/3 => 33.34 + 33.33 + 33.33)');

    // 6. Split Bill single receiver notification & exact share persistence check
    const insertedQueries = [];
    const splitTestConn = {
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
      query: async (sql, params = []) => {
        insertedQueries.push({ sql, params });
        if (sql.includes('FROM bank_accounts b') && sql.includes('FOR UPDATE') && sql.includes('WHERE b.user_id = ?')) {
          return [[{ account_id: 1, balance: 25000, upi_pin: pinHash, password_hash: passwordHash }], []];
        }
        if (sql.includes('SELECT name FROM users WHERE user_id = ?')) {
          return [[{ name: 'Verify Alice' }], []];
        }
        if (sql.includes('INSERT INTO bill_splits')) {
          return [{ insertId: 10 }, []];
        }
        if (sql.includes('INSERT INTO rewards')) {
          return [{ insertId: 5 }, []];
        }
        if (sql.includes('FROM bill_split_members m')) {
          return [[{
            member_id: 2,
            share_amount: 33.33,
            has_paid: 0,
            split_id: 10,
            creator_id: 1,
            title: 'Uneven Tea Split',
            split_status: 'ACTIVE',
            creator_upi: 'verify_alice@smartpay',
            creator_name: 'Verify Alice'
          }], []];
        }
        if (sql.includes('FROM bank_accounts') && sql.includes('is_primary = TRUE') && !sql.includes('FOR UPDATE')) {
          return [[{ account_id: sql.includes('WHERE user_id = ?') && params[0] === 2 ? 2 : 1 }], []];
        }
        if (sql.includes('FROM users WHERE user_id = ?')) {
          return [[{ user_id: 1, name: 'Verify Alice', upi_id: 'verify_alice@smartpay', email: 'alice@example.com', phone: '9990001111' }], []];
        }
        if (sql.includes('FROM bank_accounts b') && sql.includes('FOR UPDATE')) {
          return [[
            { account_id: 1, user_id: 1, balance: 25000, bank_name: 'HDFC Bank', account_number: rawAccountNumber, upi_pin: pinHash, password_hash: passwordHash },
            { account_id: 2, user_id: 2, balance: 18500, bank_name: 'SBI', account_number: '50100999881122', upi_pin: pinHash, password_hash: passwordHash }
          ], []];
        }
        if (sql.includes('SELECT COUNT(*) AS count')) {
          return [[{ count: 1 }], []];
        }
        if (sql.includes('INSERT INTO transactions')) {
          return [{ insertId: 99 }, []];
        }
        return [[{ affectedRows: 1 }], []];
      }
    };
    db.pool.getConnection = async () => splitTestConn;

    let createBody = null;
    await createSplit(
      { user: { user_id: 1 }, body: { title: 'Uneven Tea Split', total_amount: 100, member_ids: [2, 3], pin: '1234' } },
      { status() { return this; }, json(p) { createBody = p; return this; } },
      (err) => { throw err; }
    );
    assert.equal(createBody.data.creator_share, 33.34);
    assert.equal(createBody.data.per_person_amount, 33.33);
    assert.equal(createBody.data.rounding_remainder, 0.01);

    insertedQueries.length = 0;
    const { settleShare } = require('../src/controllers/splitController');
    let settleBody = null;
    await settleShare(
      { user: { user_id: 2 }, params: { id: '10' }, body: { pin: '1234' } },
      { status() { return this; }, json(p) { settleBody = p; return this; } },
      (err) => { throw err; }
    );
    assert.equal(settleBody.success, true);

    const notifInserts = insertedQueries.filter((q) => q.sql.includes('INSERT INTO notifications'));
    assert.equal(notifInserts.length, 2, 'Should insert exactly 1 payer Payment Sent and 1 creator Bill Share Paid notification');
    assert.ok(notifInserts.some((q) => q.sql.includes("'Payment Sent'")));
    assert.ok(notifInserts.some((q) => q.sql.includes("'Bill Share Paid'")));
    assert.ok(!notifInserts.some((q) => q.sql.includes("'Money Received'")), 'Creator must not receive duplicate Money Received alert on split settlement');
    console.log('  ✅ PASS: settleShare creates single creator notification (no duplicate Money Received alert)');

    console.log('====================================================');
    console.log('🎉 ALL 7 NON-DESTRUCTIVE AUDIT REGRESSION TESTS PASSED');
    console.log('====================================================');
  } finally {
    db.pool.query = originalPoolQuery;
    db.pool.getConnection = originalGetConnection;
  }
}

run().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
