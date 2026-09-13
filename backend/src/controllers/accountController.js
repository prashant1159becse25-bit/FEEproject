const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Get all accounts of the logged-in user
 */
async function getAccounts(req, res, next) {
  try {
    const [accounts] = await pool.query(
      `SELECT account_id, bank_name, account_number, ifsc_code, balance, is_primary, created_at 
       FROM bank_accounts 
       WHERE user_id = ? 
       ORDER BY is_primary DESC, created_at ASC`,
      [req.user.user_id]
    );

    return successResponse(res, accounts);
  } catch (error) {
    next(error);
  }
}

/**
 * Get current balance of the logged-in user's primary bank account
 */
async function getBalance(req, res, next) {
  try {
    const [accounts] = await pool.query(
      `SELECT account_id, bank_name, account_number, balance 
       FROM bank_accounts 
       WHERE user_id = ? AND is_primary = TRUE`,
      [req.user.user_id]
    );

    if (accounts.length === 0) {
      return errorResponse(res, 'No primary bank account found for user.', 404);
    }

    return successResponse(res, {
      account_id: accounts[0].account_id,
      bank_name: accounts[0].bank_name,
      account_number: accounts[0].account_number,
      balance: parseFloat(accounts[0].balance)
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Add Simulated Demo Funds (for educational demonstration testing)
 */
async function addDemoFunds(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { amount = 5000 } = req.body;
    const numAmount = parseFloat(amount);

    if (isNaN(numAmount) || numAmount <= 0 || numAmount > 100000) {
      return errorResponse(res, 'Deposit amount must be between ₹1 and ₹1,00,000.', 400);
    }

    await connection.beginTransaction();

    const [accounts] = await connection.query(
      `SELECT account_id, balance FROM bank_accounts WHERE user_id = ? AND is_primary = TRUE FOR UPDATE`,
      [req.user.user_id]
    );

    if (accounts.length === 0) {
      throw new Error('Primary bank account not found.');
    }

    const account = accounts[0];
    const newBalance = parseFloat(account.balance) + numAmount;

    await connection.query(
      'UPDATE bank_accounts SET balance = balance + ? WHERE account_id = ?',
      [numAmount, account.account_id]
    );

    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type) 
       VALUES (?, 'Demo Funds Deposited', ?, 'SYSTEM')`,
      [req.user.user_id, `₹${numAmount.toFixed(2)} simulated money was added to your account.`]
    );

    await connection.commit();

    return successResponse(res, {
      new_balance: newBalance,
      added_amount: numAmount
    }, `Successfully deposited ₹${numAmount.toFixed(2)} simulated funds.`);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getAccounts,
  getBalance,
  addDemoFunds
};
