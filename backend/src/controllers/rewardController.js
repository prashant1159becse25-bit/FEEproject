const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { capSimulatedRewardAmount } = require('../utils/rewardPool');

/**
 * Get all rewards for logged-in user
 */
async function getRewards(req, res, next) {
  try {
    const userId = req.user.user_id;

    const [rewards] = await pool.query(
      `SELECT reward_id, title, amount, is_scratched, scratched_at, created_at 
       FROM rewards 
       WHERE user_id = ? 
       ORDER BY is_scratched ASC, created_at DESC`,
      [userId]
    );

    const [sumResult] = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) as total_cashback 
       FROM rewards 
       WHERE user_id = ? AND is_scratched = TRUE`,
      [userId]
    );

    const totalCashback = parseFloat(sumResult[0].total_cashback || 0);
    const unscratchedCount = rewards.filter(r => !r.is_scratched).length;

    return successResponse(res, {
      total_cashback: totalCashback,
      unscratched_count: unscratchedCount,
      rewards: rewards.map(r => ({
        ...r,
        amount: r.is_scratched ? parseFloat(r.amount) : capSimulatedRewardAmount(r.amount)
      }))
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Scratch a card and credit cashback atomically to user's primary bank account
 */
async function scratchReward(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const userId = req.user.user_id;
    const rewardId = parseInt(req.params.id, 10);

    if (isNaN(rewardId)) {
      return errorResponse(res, 'Invalid reward ID.', 400);
    }

    await connection.beginTransaction();

    // 1. Fetch and Lock the Reward
    const [rewards] = await connection.query(
      `SELECT reward_id, title, amount, is_scratched 
       FROM rewards 
       WHERE reward_id = ? AND user_id = ? 
       FOR UPDATE`,
      [rewardId, userId]
    );

    if (rewards.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Reward not found or does not belong to you.', 404);
    }

    const reward = rewards[0];

    if (reward.is_scratched) {
      await connection.rollback();
      return errorResponse(res, 'This reward card has already been claimed.', 400);
    }

    const cashbackAmount = capSimulatedRewardAmount(reward.amount);

    // 2. Fetch and Lock user's primary bank account
    const [accounts] = await connection.query(
      `SELECT account_id, balance, bank_name, account_number 
       FROM bank_accounts 
       WHERE user_id = ? AND is_primary = TRUE 
       FOR UPDATE`,
      [userId]
    );

    if (accounts.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Primary bank account not found.', 404);
    }

    const account = accounts[0];
    const newBalance = parseFloat(account.balance) + cashbackAmount;

    // 3. Mark reward as scratched and persist enforced ₹5 cap if needed
    await connection.query(
      `UPDATE rewards 
       SET is_scratched = TRUE, scratched_at = NOW(), amount = ? 
       WHERE reward_id = ?`,
      [cashbackAmount, rewardId]
    );

    // 4. Atomically credit funds into bank account
    await connection.query(
      `UPDATE bank_accounts 
       SET balance = balance + ? 
       WHERE account_id = ?`,
      [cashbackAmount, account.account_id]
    );

    // 4.5 Record simulated cashback credit in transactions history
    let rewardTxnRef = null;
    const [issuerRows] = await connection.query(
      `SELECT u.user_id, b.account_id
       FROM users u
       JOIN bank_accounts b ON u.user_id = b.user_id AND b.is_primary = TRUE
       WHERE u.user_id != ?
       ORDER BY FIELD(u.upi_id, 'admin@smartpay', 'bills@smartpay', 'rewards@smartpay') DESC, u.user_id ASC
       LIMIT 1`,
      [userId]
    );

    if (issuerRows.length > 0) {
      const now = new Date();
      const datePart = now.toISOString().slice(2, 10).replace(/-/g, '');
      const timePart = now.toTimeString().slice(0, 8).replace(/:/g, '');
      const randPart = Math.random().toString(16).substring(2, 6).toUpperCase();
      rewardTxnRef = `RWD${datePart}${timePart}${randPart}`;

      await connection.query(
        `INSERT INTO transactions (
          txn_reference,
          sender_id,
          receiver_id,
          sender_account_id,
          receiver_account_id,
          amount,
          category,
          description,
          transaction_type,
          status
        ) VALUES (?, ?, ?, ?, ?, ?, 'Other', ?, 'RECEIVE', 'SUCCESS')`,
        [
          rewardTxnRef,
          issuerRows[0].user_id,
          userId,
          issuerRows[0].account_id,
          account.account_id,
          cashbackAmount,
          `Simulated SmartPay Reward: ${reward.title}`
        ]
      );
    }

    // 5. Insert notification
    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type) 
       VALUES (?, 'Simulated SmartPay Reward Received!', ?, 'PAYMENT_RECEIVED')`,
      [
        userId,
        `Congratulations! ₹${cashbackAmount.toFixed(2)} simulated cashback was credited to your account from ${reward.title}.`
      ]
    );

    await connection.commit();

    return successResponse(res, {
      reward_id: rewardId,
      amount: cashbackAmount,
      new_balance: newBalance,
      txn_reference: rewardTxnRef,
      title: reward.title
    }, `₹${cashbackAmount.toFixed(2)} simulated cashback credited to your account!`);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getRewards,
  scratchReward
};
