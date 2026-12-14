const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { hashUpiPin } = require('../utils/upiPin');
const { maskAccountNumber } = require('../utils/masking');

let bankSchemaReady = false;

async function ensureBankAccountSchema() {
  if (bankSchemaReady) return;
  const [cols] = await pool.query(
    "SHOW COLUMNS FROM bank_accounts LIKE 'account_holder_name'"
  );
  if (cols.length === 0) {
    await pool.query(
      'ALTER TABLE bank_accounts ADD COLUMN account_holder_name VARCHAR(100) NULL AFTER bank_name'
    );
  }
  bankSchemaReady = true;
}

/**
 * Get all simulated bank accounts of the logged-in user (with masked account numbers)
 */
async function getAccounts(req, res, next) {
  try {
    await ensureBankAccountSchema();
    const [accounts] = await pool.query(
      `SELECT b.account_id, b.bank_name, COALESCE(b.account_holder_name, u.name) AS account_holder_name,
              b.account_number, b.ifsc_code, b.balance, b.is_primary, b.created_at
       FROM bank_accounts b
       JOIN users u ON b.user_id = u.user_id
       WHERE b.user_id = ?
       ORDER BY b.is_primary DESC, b.created_at ASC`,
      [req.user.user_id]
    );

    const formatted = accounts.map((acc) => ({
      account_id: acc.account_id,
      bank_name: acc.bank_name,
      account_holder_name: acc.account_holder_name,
      masked_account_number: maskAccountNumber(acc.account_number),
      last4: String(acc.account_number || '').slice(-4),
      ifsc_code: acc.ifsc_code,
      balance: parseFloat(acc.balance || 0),
      is_primary: Boolean(acc.is_primary),
      created_at: acc.created_at
    }));

    return successResponse(res, formatted);
  } catch (error) {
    next(error);
  }
}

/**
 * Add a new simulated bank account for the logged-in user
 */
async function addBankAccount(req, res, next) {
  const connection = await pool.getConnection();
  try {
    await ensureBankAccountSchema();
    const userId = req.user.user_id;
    const {
      bank_name,
      account_holder_name,
      account_number,
      ifsc_code,
      is_primary = false
    } = req.body;

    const cleanBank = String(bank_name || '').trim();
    const cleanHolder = String(account_holder_name || '').trim();
    const cleanAccNum = String(account_number || '').replace(/\s+/g, '');
    const cleanIfsc = String(ifsc_code || '').trim().toUpperCase();

    if (!cleanBank || cleanBank.length > 100) {
      return errorResponse(res, 'Valid bank name is required (max 100 characters).', 400);
    }

    if (!cleanHolder || cleanHolder.length > 100) {
      return errorResponse(res, 'Account holder name is required (max 100 characters).', 400);
    }

    if (!/^\d{9,18}$/.test(cleanAccNum)) {
      return errorResponse(res, 'Account number must contain 9 to 18 numeric digits.', 400);
    }

    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      return errorResponse(res, 'Enter a valid 11-character IFSC code (e.g. HDFC0000240).', 400);
    }

    const [existingAcc] = await connection.query(
      'SELECT account_id FROM bank_accounts WHERE account_number = ?',
      [cleanAccNum]
    );
    if (existingAcc.length > 0) {
      return errorResponse(res, 'This simulated bank account number is already registered.', 409);
    }

    await connection.beginTransaction();

    // Inherit existing primary UPI PIN hash so payments work seamlessly if switched
    const [existingUserAccounts] = await connection.query(
      'SELECT account_id, upi_pin FROM bank_accounts WHERE user_id = ? ORDER BY is_primary DESC LIMIT 1 FOR UPDATE',
      [userId]
    );

    const inheritedPinHash = existingUserAccounts[0]?.upi_pin || (await hashUpiPin('1234'));
    const makePrimary = existingUserAccounts.length === 0 ? true : Boolean(is_primary);

    if (makePrimary && existingUserAccounts.length > 0) {
      await connection.query(
        'UPDATE bank_accounts SET is_primary = FALSE WHERE user_id = ?',
        [userId]
      );
    }

    const [insertRes] = await connection.query(
      `INSERT INTO bank_accounts (user_id, bank_name, account_holder_name, account_number, ifsc_code, balance, is_primary, upi_pin)
       VALUES (?, ?, ?, ?, ?, 0.00, ?, ?)`,
      [userId, cleanBank, cleanHolder, cleanAccNum, cleanIfsc, makePrimary, inheritedPinHash]
    );

    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES (?, 'Simulated Bank Account Linked', ?, 'SYSTEM')`,
      [userId, `${cleanBank} (${maskAccountNumber(cleanAccNum)}) was added to your SmartPay profile.`]
    );

    await connection.commit();

    return successResponse(
      res,
      {
        account_id: insertRes.insertId,
        bank_name: cleanBank,
        account_holder_name: cleanHolder,
        masked_account_number: maskAccountNumber(cleanAccNum),
        last4: cleanAccNum.slice(-4),
        ifsc_code: cleanIfsc,
        balance: 0,
        is_primary: makePrimary
      },
      'Simulated bank account added successfully!',
      201
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Set one of the authenticated user's bank accounts as primary
 */
async function setPrimaryAccount(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const userId = req.user.user_id;
    const accountId = parseInt(req.params.id, 10);

    if (Number.isNaN(accountId)) {
      return errorResponse(res, 'Invalid bank account ID.', 400);
    }

    await connection.beginTransaction();

    const [userAccounts] = await connection.query(
      'SELECT account_id, bank_name FROM bank_accounts WHERE user_id = ? FOR UPDATE',
      [userId]
    );

    const target = userAccounts.find((a) => a.account_id === accountId);
    if (!target) {
      await connection.rollback();
      return errorResponse(res, 'Bank account not found or unauthorized.', 404);
    }

    await connection.query('UPDATE bank_accounts SET is_primary = FALSE WHERE user_id = ?', [userId]);
    await connection.query(
      'UPDATE bank_accounts SET is_primary = TRUE WHERE account_id = ? AND user_id = ?',
      [accountId, userId]
    );

    await connection.commit();

    return successResponse(
      res,
      { account_id: accountId, is_primary: true },
      `${target.bank_name} is now your primary SmartPay account.`
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Safely remove a non-primary simulated bank account
 */
async function deleteBankAccount(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const userId = req.user.user_id;
    const accountId = parseInt(req.params.id, 10);

    if (Number.isNaN(accountId)) {
      return errorResponse(res, 'Invalid bank account ID.', 400);
    }

    await connection.beginTransaction();

    const [userAccounts] = await connection.query(
      'SELECT account_id, bank_name, balance, is_primary FROM bank_accounts WHERE user_id = ? FOR UPDATE',
      [userId]
    );

    const target = userAccounts.find((a) => a.account_id === accountId);
    if (!target) {
      await connection.rollback();
      return errorResponse(res, 'Bank account not found or unauthorized.', 404);
    }

    if (userAccounts.length <= 1) {
      await connection.rollback();
      return errorResponse(res, 'At least one bank account must remain linked to your SmartPay profile.', 400);
    }

    if (target.is_primary) {
      await connection.rollback();
      return errorResponse(res, 'Primary bank account cannot be removed. Set another account as primary first.', 400);
    }

    if (parseFloat(target.balance || 0) > 0) {
      await connection.rollback();
      return errorResponse(res, 'Cannot remove a bank account that still holds a simulated balance.', 400);
    }

    const [txnRefs] = await connection.query(
      'SELECT transaction_id FROM transactions WHERE sender_account_id = ? OR receiver_account_id = ? LIMIT 1',
      [accountId, accountId]
    );

    if (txnRefs.length > 0) {
      await connection.rollback();
      return errorResponse(
        res,
        'This bank account has historical ledger transactions and cannot be deleted for audit integrity.',
        400
      );
    }

    await connection.query('DELETE FROM bank_accounts WHERE account_id = ? AND user_id = ?', [
      accountId,
      userId
    ]);

    await connection.commit();

    return successResponse(res, null, `${target.bank_name} account removed safely.`);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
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
      masked_account_number: maskAccountNumber(accounts[0].account_number),
      balance: parseFloat(accounts[0].balance)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAccounts,
  addBankAccount,
  setPrimaryAccount,
  deleteBankAccount,
  getBalance
};
