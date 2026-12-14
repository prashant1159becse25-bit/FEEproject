const { pool } = require('../config/db');
const { successResponse } = require('../utils/response');
const { maskAccountNumber } = require('../utils/masking');

/**
 * Get System-wide Aggregated Statistics
 */
async function getSystemStatistics(req, res, next) {
  try {
    // 1. Total registered users
    const [userCountRows] = await pool.query('SELECT COUNT(*) as total_users FROM users');
    const totalUsers = userCountRows[0].total_users;

    // 2. Transaction aggregates
    const [txnStats] = await pool.query(
      `SELECT 
        COUNT(transaction_id) as total_transactions,
        SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END) as successful_transactions,
        SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed_transactions,
        COALESCE(SUM(CASE WHEN status = 'SUCCESS' THEN amount ELSE 0 END), 0) as total_volume_transferred
       FROM transactions`
    );

    const stats = txnStats[0];

    // 3. Category distribution system-wide
    const [categories] = await pool.query(
      `SELECT category, COUNT(transaction_id) as count, COALESCE(SUM(amount), 0) as total_amount
       FROM transactions
       WHERE status = 'SUCCESS'
       GROUP BY category
       ORDER BY total_amount DESC`
    );

    // 4. Monthly system volume
    const [monthlyVolume] = await pool.query(
      `SELECT 
        DATE_FORMAT(created_at, '%Y-%m') as month,
        COUNT(transaction_id) as transaction_count,
        COALESCE(SUM(amount), 0) as volume
       FROM transactions
       WHERE status = 'SUCCESS'
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month ASC
       LIMIT 6`
    );

    // 5. Recent global transactions (anonymized/safe, showing only names and amounts)
    const [recentGlobal] = await pool.query(
      `SELECT 
        t.transaction_id,
        t.txn_reference,
        t.amount,
        t.category,
        t.status,
        t.created_at,
        s.name as sender_name,
        r.name as receiver_name
       FROM transactions t
       JOIN users s ON t.sender_id = s.user_id
       JOIN users r ON t.receiver_id = r.user_id
       ORDER BY t.created_at DESC
       LIMIT 10`
    );

    return successResponse(res, {
      total_users: totalUsers,
      total_transactions: stats.total_transactions,
      successful_transactions: stats.successful_transactions,
      failed_transactions: stats.failed_transactions,
      total_volume_transferred: parseFloat(stats.total_volume_transferred),
      success_rate: stats.total_transactions > 0 
        ? ((stats.successful_transactions / stats.total_transactions) * 100).toFixed(1) 
        : 100,
      categories: categories.map(c => ({
        category: c.category,
        count: c.count,
        total_amount: parseFloat(c.total_amount)
      })),
      monthly_volume: monthlyVolume.map(m => ({
        month: m.month,
        transaction_count: m.transaction_count,
        volume: parseFloat(m.volume)
      })),
      recent_transactions: recentGlobal.map(g => ({
        ...g,
        amount: parseFloat(g.amount)
      }))
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Safe User List with Account Balances (No sensitive data like passwords or tokens)
 */
async function getAllUsers(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT 
        u.user_id,
        u.name,
        u.email,
        u.phone,
        u.upi_id,
        u.role,
        u.created_at,
        b.bank_name,
        b.account_number,
        COALESCE(b.balance, 0.00) as balance,
        (SELECT COUNT(*) FROM transactions t WHERE t.sender_id = u.user_id AND t.status = 'SUCCESS') as sent_txns,
        (SELECT COUNT(*) FROM transactions t WHERE t.receiver_id = u.user_id AND t.status = 'SUCCESS') as received_txns
       FROM users u
       LEFT JOIN bank_accounts b ON u.user_id = b.user_id AND b.is_primary = TRUE
       ORDER BY u.user_id ASC`
    );

    return successResponse(res, rows.map(u => {
      const maskedAccount = u.account_number ? maskAccountNumber(u.account_number) : null;
      return {
        ...u,
        account_number: maskedAccount,
        masked_account_number: maskedAccount,
        balance: parseFloat(u.balance)
      };
    }));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getSystemStatistics,
  getAllUsers
};
