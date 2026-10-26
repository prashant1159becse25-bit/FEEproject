const app = require('../src/server');

let server;
let baseUrl;

async function run() {
  console.log('====================================================');
  console.log('🧪 TESTING NEW FEATURES: REWARDS & BILL SPLIT');
  console.log('====================================================');

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });

  try {
    // 1. Login Prince
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'prince@smartpay.demo', password: 'Demo@1234' })
    });
    const loginData = await loginRes.json();
    if (!loginData.success) throw new Error(`Prince login failed: ${loginData.message}`);
    const token = loginData.data.token;
    const authHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
    console.log('  ✅ PASS: Prince logged in successfully');

    // 2. Fetch Rewards
    const rewardsRes = await fetch(`${baseUrl}/rewards`, { headers: authHeaders });
    const rewardsData = await rewardsRes.json();
    if (!rewardsData.success) throw new Error(`Fetch rewards failed: ${rewardsData.message}`);
    console.log(`  ✅ PASS: Rewards fetched. Total cashback: ₹${rewardsData.data.total_cashback}, Unscratched: ${rewardsData.data.unscratched_count}`);

    // If unscratched reward exists, scratch it
    const unscratched = rewardsData.data.rewards.find(r => !r.is_scratched);
    if (unscratched) {
      const scratchRes = await fetch(`${baseUrl}/rewards/${unscratched.reward_id}/scratch`, {
        method: 'POST',
        headers: authHeaders
      });
      const scratchData = await scratchRes.json();
      if (!scratchData.success) throw new Error(`Scratch failed: ${scratchData.message}`);
      console.log(`  ✅ PASS: Scratched reward #${unscratched.reward_id}! Won ₹${scratchData.data.amount}, New Balance: ₹${scratchData.data.new_balance}`);
    }

    // 3. Make a payment >= 50 to test automatic scratch card award
    const payRes = await fetch(`${baseUrl}/transactions`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        receiver: 'ayush@smartpay.demo',
        amount: 100,
        category: 'Food',
        description: 'Dinner test',
        pin: '1234'
      })
    });
    const payData = await payRes.json();
    if (!payData.success) throw new Error(`Payment failed: ${payData.message}`);
    console.log(`  ✅ PASS: Payment of ₹100 completed. Scratch card awarded: ${payData.data.reward ? `₹${payData.data.reward.amount} card won!` : 'No card'}`);

    // 4. Test Bill Split with wrong PIN (should fail)
    const badSplitRes = await fetch(`${baseUrl}/splits`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Capstone Celebration Pizza',
        total_amount: 600,
        member_ids: [2, 3],
        pin: '9999'
      })
    });
    const badSplitData = await badSplitRes.json();
    if (badSplitData.success) throw new Error('Create split with wrong PIN should have failed');
    console.log('  ✅ PASS: Create split rejected with wrong UPI PIN');

    // 4b. Test Bill Split with correct PIN (1234)
    const splitRes = await fetch(`${baseUrl}/splits`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Capstone Celebration Pizza',
        total_amount: 600,
        member_ids: [2, 3], // Ayush (2) and Pulkit (3)
        pin: '1234'
      })
    });
    const splitData = await splitRes.json();
    if (!splitData.success) throw new Error(`Create split failed: ${splitData.message}`);
    const splitId = splitData.data.split_id;
    console.log(`  ✅ PASS: Created bill split #${splitId} with valid UPI PIN: ₹600 split between 3 people (₹${splitData.data.per_person_amount}/person)`);

    // 5. Fetch Splits
    const getSplitsRes = await fetch(`${baseUrl}/splits`, { headers: authHeaders });
    const getSplitsData = await getSplitsRes.json();
    if (!getSplitsData.success) throw new Error('Get splits failed');
    const mySplit = getSplitsData.data.find(s => s.split_id === splitId);
    if (!mySplit) throw new Error('Created split not found in list');
    console.log(`  ✅ PASS: Bill split verified in active list with ${mySplit.paid_count}/${mySplit.members_count} paid`);

    // 6. Login as Ayush and settle share
    const ayushLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: 'ayush@smartpay.demo', password: 'Demo@1234' })
    });
    const ayushLoginData = await ayushLogin.json();
    const ayushHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${ayushLoginData.data.token}`
    };
    const settleRes = await fetch(`${baseUrl}/splits/${splitId}/settle`, {
      method: 'POST',
      headers: ayushHeaders,
      body: JSON.stringify({ pin: '1234' })
    });
    const settleData = await settleRes.json();
    if (!settleData.success) throw new Error(`Settle share failed: ${settleData.message}`);
    console.log(`  ✅ PASS: Ayush settled share of ₹${settleData.data.amount_paid} to Prince with UPI PIN!`);

    console.log('====================================================');
    console.log('🎉 ALL NEW FEATURES TESTED & VERIFIED 100% WORKING!');
    console.log('====================================================');
  } catch (err) {
    console.error('❌ Test failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (server) server.close();
    process.exit(process.exitCode || 0);
  }
}

run();
