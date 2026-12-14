const { pool } = require('../config/db');
const { executePayment } = require('../services/paymentService');
const { normalizePagination } = require('../utils/pagination');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Send Money (Simulated Payment)
 */
async function sendMoney(req, res, next) {
  try {
    const { receiver, amount, category, description, pin } = req.body;

    if (!receiver) {
      return errorResponse(res, 'Receiver UPI ID, phone, or email is required.', 400);
    }

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      return errorResponse(res, 'Valid payment amount is required.', 400);
    }

    if (!pin || String(pin).trim() === '') {
      return errorResponse(res, '4-digit UPI PIN is required to authorize payment.', 400);
    }

    const receipt = await executePayment({
      senderId: req.user.user_id,
      receiverIdentifier: receiver,
      amount: parseFloat(amount),
      category: category || 'Other',
      description: description || '',
      pin: String(pin).trim()
    });

    return successResponse(res, receipt, 'Payment completed successfully!', 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Get Transactions with Filtering, Searching, and Pagination
 */
async function getTransactions(req, res, next) {
  try {
    const userId = req.user.user_id;
    const {
      type = 'ALL', // ALL, SENT, RECEIVED
      category,
      search,
      status = 'SUCCESS',
      sortBy = 'newest',
      page = 1,
      limit = 20
    } = req.query;

    const {
      page: safePage,
      limit: safeLimit,
      offset
    } = normalizePagination(page, limit, { defaultPage: 1, defaultLimit: 20 });
    const whereClauses = [];
    const params = [];

    // Filter by Direction
    if (type.toUpperCase() === 'SENT') {
      whereClauses.push('t.sender_id = ?');
      params.push(userId);
    } else if (type.toUpperCase() === 'RECEIVED') {
      whereClauses.push('t.receiver_id = ?');
      params.push(userId);
    } else {
      whereClauses.push('(t.sender_id = ? OR t.receiver_id = ?)');
      params.push(userId, userId);
    }

    // Filter by Status
    if (status && status.toUpperCase() !== 'ALL') {
      whereClauses.push('t.status = ?');
      params.push(status.toUpperCase());
    }

    // Filter by Category
    if (category && category.toUpperCase() !== 'ALL') {
      whereClauses.push('t.category = ?');
      params.push(category);
    }

    // Search by note, reference, counterparty name
    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      whereClauses.push('(t.description LIKE ? OR t.txn_reference LIKE ? OR s.name LIKE ? OR r.name LIKE ? OR s.upi_id LIKE ? OR r.upi_id LIKE ?)');
      params.push(term, term, term, term, term, term);
    }

    // Sorting
    let orderClause = 'ORDER BY t.created_at DESC';
    if (sortBy === 'oldest') {
      orderClause = 'ORDER BY t.created_at ASC';
    } else if (sortBy === 'amount_high') {
      orderClause = 'ORDER BY t.amount DESC';
    } else if (sortBy === 'amount_low') {
      orderClause = 'ORDER BY t.amount ASC';
    }

    // Main Query
    const query = `
      SELECT 
        t.transaction_id,
        t.txn_reference,
        t.sender_id,
        t.receiver_id,
        t.amount,
        t.category,
        t.description,
        t.status,
        t.created_at,
        s.name AS sender_name,
        s.upi_id AS sender_upi,
        s.profile_image AS sender_image,
        r.name AS receiver_name,
        r.upi_id AS receiver_upi,
        r.profile_image AS receiver_image,
        CASE WHEN t.sender_id = ? THEN 'SEND' ELSE 'RECEIVE' END AS flow_direction
      FROM transactions t
      JOIN users s ON t.sender_id = s.user_id
      JOIN users r ON t.receiver_id = r.user_id
      WHERE ${whereClauses.join(' AND ')}
      ${orderClause}
      LIMIT ? OFFSET ?
    `;

    // Count Query for pagination
    const countQuery = `
      SELECT COUNT(*) AS total
      FROM transactions t
      JOIN users s ON t.sender_id = s.user_id
      JOIN users r ON t.receiver_id = r.user_id
      WHERE ${whereClauses.join(' AND ')}
    `;

    const finalQueryParams = [userId, ...params, safeLimit, offset];
    const [rows] = await pool.query(query, finalQueryParams);
    const [countRows] = await pool.query(countQuery, params);

    const total = countRows[0]?.total || 0;

    return successResponse(res, {
      transactions: rows.map(r => ({
        ...r,
        amount: parseFloat(r.amount)
      })),
      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit)
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Specific Transaction Receipt Details
 */
async function getTransactionById(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;

    const [rows] = await pool.query(
      `SELECT 
        t.transaction_id,
        t.txn_reference,
        t.sender_id,
        t.receiver_id,
        t.amount,
        t.category,
        t.description,
        t.status,
        t.failure_reason,
        t.created_at,
        s.name AS sender_name,
        s.upi_id AS sender_upi,
        s.phone AS sender_phone,
        sa.bank_name AS sender_bank,
        r.name AS receiver_name,
        r.upi_id AS receiver_upi,
        r.phone AS receiver_phone,
        ra.bank_name AS receiver_bank,
        f.rating,
        f.comment AS feedback_comment,
        CASE WHEN t.sender_id = ? THEN 'SEND' ELSE 'RECEIVE' END AS flow_direction
      FROM transactions t
      JOIN users s ON t.sender_id = s.user_id
      JOIN users r ON t.receiver_id = r.user_id
      JOIN bank_accounts sa ON t.sender_account_id = sa.account_id
      JOIN bank_accounts ra ON t.receiver_account_id = ra.account_id
      LEFT JOIN feedback f ON t.transaction_id = f.transaction_id AND f.user_id = ?
      WHERE (t.transaction_id = ? OR t.txn_reference = ?) 
        AND (t.sender_id = ? OR t.receiver_id = ?)`,
      [userId, userId, id, id, userId, userId]
    );

    if (rows.length === 0) {
      return errorResponse(res, 'Transaction not found or unauthorized.', 404);
    }

    const txn = rows[0];
    return successResponse(res, {
      ...txn,
      amount: parseFloat(txn.amount)
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Add Feedback / Rating for Transaction
 */
async function submitFeedback(req, res, next) {
  try {
    const userId = req.user.user_id;
    const { id } = req.params;
    const { rating, comment } = req.body;

    const numRating = parseInt(rating, 10);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return errorResponse(res, 'Rating must be an integer between 1 and 5.', 400);
    }

    // Verify transaction belongs to user
    const [txns] = await pool.query(
      'SELECT transaction_id FROM transactions WHERE transaction_id = ? AND (sender_id = ? OR receiver_id = ?)',
      [id, userId, userId]
    );

    if (txns.length === 0) {
      return errorResponse(res, 'Transaction not found.', 404);
    }

    await pool.query(
      `INSERT INTO feedback (user_id, transaction_id, rating, comment) 
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)`,
      [userId, id, numRating, comment || '']
    );

    return successResponse(res, null, 'Feedback submitted successfully.');
  } catch (error) {
    next(error);
  }
}

module.exports = {
  sendMoney,
  getTransactions,
  getTransactionById,
  submitFeedback
};
