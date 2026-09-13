const { pool } = require('../config/db');
const { successResponse } = require('../utils/response');

/**
 * Get Overall Financial KPI Summary for Logged-in User
 */
async function getSummary(req, res, next) {
  try {
    const userId = req.user.user_id;

    // 1. Current balance
    const [balanceRows] = await pool.query(
      'SELECT balance FROM bank_accounts WHERE user_id = ? AND is_primary = TRUE',
      [userId]
    );
    const balance = parseFloat(balanceRows[0]?.balance || 0);

    // 2. Sent & Received Aggregates
    const [summaryRows] = await pool.query(
      `SELECT 
        COALESCE(SUM(CASE WHEN sender_id = ? AND status = 'SUCCESS' THEN amount ELSE 0 END), 0) AS total_spent,
        COALESCE(SUM(CASE WHEN receiver_id = ? AND status = 'SUCCESS' THEN amount ELSE 0 END), 0) AS total_received,
        COUNT(CASE WHEN sender_id = ? AND status = 'SUCCESS' THEN 1 END) AS sent_count,
        COUNT(CASE WHEN receiver_id = ? AND status = 'SUCCESS' THEN 1 END) AS received_count
       FROM transactions`,
      [userId, userId, userId, userId]
    );

    const totalSpent = parseFloat(summaryRows[0]?.total_spent || 0);
    const totalReceived = parseFloat(summaryRows[0]?.total_received || 0);
    const sentCount = parseInt(summaryRows[0]?.sent_count || 0, 10);
    const receivedCount = parseInt(summaryRows[0]?.received_count || 0, 10);

    // 3. Largest single expense
    const [maxExpenseRows] = await pool.query(
      `SELECT t.amount, t.category, t.description, t.created_at, r.name AS recipient_name
       FROM transactions t
       JOIN users r ON t.receiver_id = r.user_id
       WHERE t.sender_id = ? AND t.status = 'SUCCESS'
       ORDER BY t.amount DESC
       LIMIT 1`,
      [userId]
    );

    return successResponse(res, {
      current_balance: balance,
      total_spent: totalSpent,
      total_received: totalReceived,
      net_cashflow: totalReceived - totalSpent,
      total_transactions: sentCount + receivedCount,
      sent_count: sentCount,
      received_count: receivedCount,
      largest_expense: maxExpenseRows[0] ? {
        amount: parseFloat(maxExpenseRows[0].amount),
        category: maxExpenseRows[0].category,
        description: maxExpenseRows[0].description,
        recipient: maxExpenseRows[0].recipient_name,
        date: maxExpenseRows[0].created_at
      } : null
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Spending by Category
 */
async function getCategoryBreakdown(req, res, next) {
  try {
    const userId = req.user.user_id;

    const [rows] = await pool.query(
      `SELECT 
        category,
        COUNT(transaction_id) AS transaction_count,
        COALESCE(SUM(amount), 0) AS total_spent
       FROM transactions
       WHERE sender_id = ? AND status = 'SUCCESS'
       GROUP BY category
       ORDER BY total_spent DESC`,
      [userId]
    );

    const totalSpent = rows.reduce((acc, curr) => acc + parseFloat(curr.total_spent), 0);

    const categories = rows.map(r => ({
      category: r.category,
      count: parseInt(r.transaction_count, 10),
      total_spent: parseFloat(r.total_spent),
      percentage: totalSpent > 0 ? parseFloat(((parseFloat(r.total_spent) / totalSpent) * 100).toFixed(1)) : 0
    }));

    return successResponse(res, {
      total_spent: totalSpent,
      categories
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Monthly Financial Trends (Sent vs Received)
 */
async function getMonthlyTrends(req, res, next) {
  try {
    const userId = req.user.user_id;

    const [rows] = await pool.query(
      `SELECT 
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        DATE_FORMAT(created_at, '%b %Y') AS month_label,
        COALESCE(SUM(CASE WHEN sender_id = ? THEN amount ELSE 0 END), 0) AS sent_amount,
        COALESCE(SUM(CASE WHEN receiver_id = ? THEN amount ELSE 0 END), 0) AS received_amount,
        COUNT(transaction_id) AS transaction_count
       FROM transactions
       WHERE (sender_id = ? OR receiver_id = ?) AND status = 'SUCCESS'
       GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b %Y')
       ORDER BY month ASC
       LIMIT 12`,
      [userId, userId, userId, userId]
    );

    return successResponse(res, rows.map(r => ({
      month: r.month,
      month_label: r.month_label,
      sent: parseFloat(r.sent_amount),
      received: parseFloat(r.received_amount),
      count: parseInt(r.transaction_count, 10)
    })));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getSummary,
  getCategoryBreakdown,
  getMonthlyTrends
};
