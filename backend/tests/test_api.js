const http = require('http');
const app = require('../src/server');

// Helper to make HTTP requests against express app
function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, () => {
      const port = server.address().port;
      const payload = body ? JSON.stringify(body) : null;

      const reqHeaders = {
        'Content-Type': 'application/json',
        ...headers
      };

      if (payload) {
        reqHeaders['Content-Length'] = Buffer.byteLength(payload);
      }

      const req = http.request({
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: reqHeaders
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          server.close();
          try {
            const parsed = JSON.parse(data);
            resolve({ status: res.statusCode, body: parsed });
          } catch (e) {
            resolve({ status: res.statusCode, body: data });
          }
        });
      });

      req.on('error', (err) => {
        server.close();
        reject(err);
      });

      if (payload) {
        req.write(payload);
      }
      req.end();
    });
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('🧪 RUNNING SMARTPAY BACKEND INTEGRATION TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // Test 1: Health Check
    console.log('[Test Group 1: Server & Database Health]');
    const health = await request('GET', '/api/health');
    assert(health.status === 200 && health.body.success === true, 'Health check returns status 200 UP');

    // Test 2: Demo Login (Prince)
    console.log('\n[Test Group 2: Authentication]');
    const loginRes = await request('POST', '/api/auth/login', {
      identifier: 'prince@smartpay.demo',
      password: 'Demo@1234'
    });
    assert(loginRes.status === 200 && loginRes.body.data.token, 'Demo user Prince logs in successfully');
    assert(
      String(loginRes.body.data?.user?.account_number || '').startsWith('•••• •••• '),
      'Login payload masks bank account number'
    );
    const princeToken = loginRes.body.data?.token;
    const princeInitialBalance = loginRes.body.data?.user?.balance;

    // Test 3: Invalid Password Login
    const badLogin = await request('POST', '/api/auth/login', {
      identifier: 'prince@smartpay.demo',
      password: 'WrongPassword'
    });
    assert(badLogin.status === 401, 'Invalid password is rejected with status 401');

    // Test 4: Register New User
    const uniqueEmail = `tester_${Date.now()}@smartpay.demo`;
    const uniquePhone = `${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    const regRes = await request('POST', '/api/auth/register', {
      name: 'Integration Tester',
      email: uniqueEmail,
      phone: uniquePhone,
      password: 'Demo@1234'
    });
    assert(regRes.status === 201 && regRes.body.data.user.balance === 10000, 'New user registered with initial ₹10,000 balance');

    // Test 5: Duplicate Registration Rejection
    const dupReg = await request('POST', '/api/auth/register', {
      name: 'Duplicate Tester',
      email: uniqueEmail,
      phone: uniquePhone,
      password: 'Demo@1234'
    });
    assert(dupReg.status === 409, 'Duplicate user registration rejected with status 409');

    // Test 6: Fetch Profile / Me
    const meRes = await request('GET', '/api/auth/me', null, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(
      meRes.status === 200 &&
      meRes.body.data.email === 'prince@smartpay.demo' &&
      String(meRes.body.data?.account?.account_number || '').startsWith('•••• •••• '),
      'Get /api/auth/me returns authenticated profile with masked account number'
    );

    // Test 7: Atomic Payment Transfer (Prince sends ₹500 to Ayush)
    console.log('\n[Test Group 3: Payment Transaction (ACID Simulation)]');
    
    // Check Ayush's initial balance
    const ayushLogin = await request('POST', '/api/auth/login', {
      identifier: 'ayush@smartpay.demo',
      password: 'Demo@1234'
    });
    const ayushInitialBalance = ayushLogin.body.data.user.balance;

    // Test 7a: Payment with Incorrect PIN Rejection
    const badPinRes = await request('POST', '/api/transactions', {
      receiver: 'ayush@smartpay',
      amount: 100,
      category: 'Food',
      pin: '9999' // Incorrect PIN
    }, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(badPinRes.status === 400, 'Payment with incorrect UPI PIN is rejected with HTTP 400');

    // Test 7b: Payment of ₹500 with Correct PIN
    const paymentAmount = 500.00;
    const paymentRes = await request('POST', '/api/transactions', {
      receiver: 'ayush@smartpay',
      amount: paymentAmount,
      category: 'Food',
      description: 'Automated Test Lunch',
      pin: '1234'
    }, {
      Authorization: `Bearer ${princeToken}`
    });

    assert(paymentRes.status === 201 && paymentRes.body.data.status === 'SUCCESS', 'Payment of ₹500 with correct PIN processed successfully');

    // Verify Prince's balance decreased
    const princeBalanceRes = await request('GET', '/api/accounts/balance', null, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(
      Math.abs(princeBalanceRes.body.data.balance - (princeInitialBalance - paymentAmount)) < 0.01,
      `Sender balance decreased by ₹500 (from ₹${princeInitialBalance} to ₹${princeBalanceRes.body.data.balance})`
    );

    // Verify Ayush's balance increased
    const ayushBalanceRes = await request('GET', '/api/accounts/balance', null, {
      Authorization: `Bearer ${ayushLogin.body.data.token}`
    });
    assert(
      Math.abs(ayushBalanceRes.body.data.balance - (ayushInitialBalance + paymentAmount)) < 0.01,
      `Receiver balance increased by ₹500 (from ₹${ayushInitialBalance} to ₹${ayushBalanceRes.body.data.balance})`
    );

    // Test 8: Insufficient Balance Rollback
    console.log('\n[Test Group 4: Rollback & Integrity Protection]');
    const balanceBeforeExceed = princeBalanceRes.body.data.balance;
    const exceedRes = await request('POST', '/api/transactions', {
      receiver: 'ayush@smartpay',
      amount: 50000.00,
      category: 'Shopping',
      pin: '1234'
    }, {
      Authorization: `Bearer ${princeToken}`
    });

    assert(exceedRes.status === 400 || exceedRes.body.success === false, 'Excessive payment rejected due to insufficient balance');

    // Verify sender balance is unaltered after failure (Rollback test)
    const balanceAfterExceed = await request('GET', '/api/accounts/balance', null, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(
      balanceAfterExceed.body.data.balance === balanceBeforeExceed,
      'Sender balance remained intact (Rollback verified)'
    );

    // Test 9: Self-Transfer Prevention
    const selfRes = await request('POST', '/api/transactions', {
      receiver: 'prince@smartpay',
      amount: 100.00,
      pin: '1234'
    }, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(selfRes.status === 400 || selfRes.body.success === false, 'Self-transfer attempt rejected');

    // Test 10: Analytics Summary
    console.log('\n[Test Group 5: Analytics]');
    const analyticsRes = await request('GET', '/api/analytics/summary', null, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(
      analyticsRes.status === 200 && analyticsRes.body.data.total_spent > 0,
      `Analytics summary returns real DB aggregates (Total Spent: ₹${analyticsRes.body.data.total_spent})`
    );

    // Test 11: Admin Authorization Guard
    console.log('\n[Test Group 6: Security & Role-based Authorization]');
    const userAdminRes = await request('GET', '/api/admin/statistics', null, {
      Authorization: `Bearer ${princeToken}`
    });
    assert(userAdminRes.status === 403, 'Normal user blocked from admin endpoint (403 Forbidden)');

    // Admin login
    const adminLogin = await request('POST', '/api/auth/login', {
      identifier: 'admin@smartpay.demo',
      password: 'Demo@1234'
    });
    const adminToken = adminLogin.body.data.token;

    const adminStats = await request('GET', '/api/admin/statistics', null, {
      Authorization: `Bearer ${adminToken}`
    });
    assert(
      adminStats.status === 200 && adminStats.body.data.total_users > 0,
      `Admin successfully retrieved system stats (Total users: ${adminStats.body.data.total_users})`
    );

    const adminUsers = await request('GET', '/api/admin/users', null, {
      Authorization: `Bearer ${adminToken}`
    });
    assert(
      adminUsers.status === 200 &&
      Array.isArray(adminUsers.body.data) &&
      adminUsers.body.data.every((u) => !u.account_number || String(u.account_number).startsWith('•••• •••• ')),
      'Admin user directory returns masked account numbers only'
    );

    console.log('\n====================================================');
    console.log(`📊 TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('====================================================');

    process.exit(failed > 0 ? 1 : 0);
  } catch (error) {
    console.error('Test execution error:', error);
    process.exit(1);
  }
}

runTests();
