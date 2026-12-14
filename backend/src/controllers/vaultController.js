const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');

let vaultSchemaReady = false;

async function ensureVaultSchema() {
  if (vaultSchemaReady) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vault_goals (
      goal_id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      goal_name VARCHAR(120) NOT NULL,
      target_amount DECIMAL(12, 2) NOT NULL,
      saved_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
      target_date DATE NULL,
      status ENUM('ACTIVE', 'COMPLETED', 'WITHDRAWN') NOT NULL DEFAULT 'ACTIVE',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      CONSTRAINT chk_vault_target_positive CHECK (target_amount > 0.00),
      CONSTRAINT chk_vault_saved_non_negative CHECK (saved_amount >= 0.00),
      CONSTRAINT fk_vault_goals_user FOREIGN KEY (user_id)
        REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS vault_transactions (
      vault_txn_id INT AUTO_INCREMENT PRIMARY KEY,
      goal_id INT NOT NULL,
      user_id INT NOT NULL,
      txn_type ENUM('DEPOSIT', 'WITHDRAW') NOT NULL,
      amount DECIMAL(12, 2) NOT NULL,
      balance_after DECIMAL(12, 2) NOT NULL,
      goal_saved_after DECIMAL(12, 2) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT chk_vault_txn_amount_positive CHECK (amount > 0.00),
      CONSTRAINT fk_vault_txns_goal FOREIGN KEY (goal_id)
        REFERENCES vault_goals (goal_id) ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_vault_txns_user FOREIGN KEY (user_id)
        REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  vaultSchemaReady = true;
}

function formatGoalRow(row) {
  const target = parseFloat(row.target_amount || 0);
  const saved = parseFloat(row.saved_amount || 0);
  const remaining = Math.max(0, parseFloat((target - saved).toFixed(2)));
  const progress = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

  return {
    goal_id: row.goal_id,
    goal_name: row.goal_name,
    target_amount: target,
    saved_amount: saved,
    remaining_amount: remaining,
    progress_percent: progress,
    target_date: row.target_date ? String(row.target_date).slice(0, 10) : null,
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

/**
 * Get all SmartPay Vault goals, available balance, and recent vault activity
 */
async function getVaultOverview(req, res, next) {
  try {
    await ensureVaultSchema();
    const userId = req.user.user_id;

    const [accountRows] = await pool.query(
      'SELECT balance FROM bank_accounts WHERE user_id = ? AND is_primary = TRUE',
      [userId]
    );
    const availableBalance = parseFloat(accountRows[0]?.balance || 0);

    const [goalRows] = await pool.query(
      `SELECT goal_id, goal_name, target_amount, saved_amount, target_date, status, created_at, updated_at
       FROM vault_goals
       WHERE user_id = ?
       ORDER BY FIELD(status, 'ACTIVE', 'COMPLETED', 'WITHDRAWN'), created_at DESC`,
      [userId]
    );

    const [historyRows] = await pool.query(
      `SELECT vt.vault_txn_id, vt.goal_id, vg.goal_name, vt.txn_type, vt.amount,
              vt.balance_after, vt.goal_saved_after, vt.created_at
       FROM vault_transactions vt
       JOIN vault_goals vg ON vt.goal_id = vg.goal_id
       WHERE vt.user_id = ?
       ORDER BY vt.created_at DESC
       LIMIT 25`,
      [userId]
    );

    const goals = goalRows.map(formatGoalRow);
    const totalSaved = goals.reduce((acc, g) => acc + g.saved_amount, 0);
    const completedCount = goals.filter((g) => g.saved_amount >= g.target_amount).length;

    return successResponse(res, {
      available_balance: availableBalance,
      total_saved: parseFloat(totalSaved.toFixed(2)),
      goals_count: goals.length,
      completed_count: completedCount,
      goals,
      history: historyRows.map((h) => ({
        ...h,
        amount: parseFloat(h.amount),
        balance_after: parseFloat(h.balance_after),
        goal_saved_after: parseFloat(h.goal_saved_after)
      }))
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create a new SmartPay Vault savings goal
 */
async function createVaultGoal(req, res, next) {
  try {
    await ensureVaultSchema();
    const userId = req.user.user_id;
    const { goal_name, target_amount, target_date } = req.body;

    const cleanName = String(goal_name || '').trim();
    const numTarget = parseFloat(target_amount);

    if (!cleanName || cleanName.length > 120) {
      return errorResponse(res, 'Please enter a valid goal name (max 120 characters).', 400);
    }

    if (Number.isNaN(numTarget) || numTarget <= 0 || numTarget > 10000000) {
      return errorResponse(res, 'Target amount must be greater than ₹0.', 400);
    }

    let cleanDate = null;
    if (target_date && String(target_date).trim() !== '') {
      const parsedDate = new Date(target_date);
      if (Number.isNaN(parsedDate.getTime())) {
        return errorResponse(res, 'Please provide a valid target date.', 400);
      }
      cleanDate = String(target_date).slice(0, 10);
    }

    const [insertRes] = await pool.query(
      `INSERT INTO vault_goals (user_id, goal_name, target_amount, saved_amount, target_date, status)
       VALUES (?, ?, ?, 0.00, ?, 'ACTIVE')`,
      [userId, cleanName, numTarget.toFixed(2), cleanDate]
    );

    const [rows] = await pool.query('SELECT * FROM vault_goals WHERE goal_id = ?', [insertRes.insertId]);

    return successResponse(res, formatGoalRow(rows[0]), `Savings goal "${cleanName}" created!`, 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Move funds atomically from user's primary bank account into a locked SmartPay Vault goal
 */
async function depositToVaultGoal(req, res, next) {
  const connection = await pool.getConnection();
  try {
    await ensureVaultSchema();
    const userId = req.user.user_id;
    const goalId = parseInt(req.params.id, 10);
    const numAmount = parseFloat(req.body.amount);

    if (Number.isNaN(goalId)) {
      return errorResponse(res, 'Invalid savings goal ID.', 400);
    }

    if (Number.isNaN(numAmount) || numAmount <= 0 || numAmount > 100000) {
      return errorResponse(res, 'Deposit amount must be between ₹1 and ₹1,00,000.', 400);
    }

    await connection.beginTransaction();

    const [accounts] = await connection.query(
      'SELECT account_id, balance FROM bank_accounts WHERE user_id = ? AND is_primary = TRUE FOR UPDATE',
      [userId]
    );

    if (accounts.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Primary bank account not found.', 404);
    }

    const [goals] = await connection.query(
      'SELECT * FROM vault_goals WHERE goal_id = ? AND user_id = ? FOR UPDATE',
      [goalId, userId]
    );

    if (goals.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Savings goal not found.', 404);
    }

    const account = accounts[0];
    const goal = goals[0];
    const currentBalance = parseFloat(account.balance);

    if (currentBalance < numAmount) {
      await connection.rollback();
      return errorResponse(
        res,
        `Insufficient available balance. Available: ₹${currentBalance.toFixed(2)}, Requested: ₹${numAmount.toFixed(2)}.`,
        400
      );
    }

    const currentSaved = parseFloat(goal.saved_amount);
    const targetAmount = parseFloat(goal.target_amount);
    const newSaved = parseFloat((currentSaved + numAmount).toFixed(2));
    const newBalance = parseFloat((currentBalance - numAmount).toFixed(2));
    const wasCompleted = currentSaved >= targetAmount;
    const isNowCompleted = newSaved >= targetAmount;
    const nextStatus = isNowCompleted ? 'COMPLETED' : 'ACTIVE';

    await connection.query('UPDATE bank_accounts SET balance = balance - ? WHERE account_id = ?', [
      numAmount,
      account.account_id
    ]);

    await connection.query(
      'UPDATE vault_goals SET saved_amount = ?, status = ? WHERE goal_id = ?',
      [newSaved, nextStatus, goalId]
    );

    await connection.query(
      `INSERT INTO vault_transactions (goal_id, user_id, txn_type, amount, balance_after, goal_saved_after)
       VALUES (?, ?, 'DEPOSIT', ?, ?, ?)`,
      [goalId, userId, numAmount, newBalance, newSaved]
    );

    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES (?, ?, ?, 'SYSTEM')`,
      [
        userId,
        isNowCompleted && !wasCompleted ? 'Vault Goal Achieved!' : 'Saved to SmartPay Vault',
        `₹${numAmount.toFixed(2)} moved into "${goal.goal_name}" (${Math.min(100, Math.round((newSaved / targetAmount) * 100))}% of ₹${targetAmount.toFixed(2)}).`
      ]
    );

    await connection.commit();

    const [updatedRows] = await pool.query('SELECT * FROM vault_goals WHERE goal_id = ?', [goalId]);

    return successResponse(
      res,
      {
        goal: formatGoalRow(updatedRows[0]),
        new_balance: newBalance,
        goal_completed: !wasCompleted && isNowCompleted
      },
      `₹${numAmount.toFixed(2)} moved to "${goal.goal_name}"!`
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Unlock / withdraw savings atomically from a SmartPay Vault goal back to primary balance
 */
async function withdrawFromVaultGoal(req, res, next) {
  const connection = await pool.getConnection();
  try {
    await ensureVaultSchema();
    const userId = req.user.user_id;
    const goalId = parseInt(req.params.id, 10);
    const numAmount = parseFloat(req.body.amount);

    if (Number.isNaN(goalId)) {
      return errorResponse(res, 'Invalid savings goal ID.', 400);
    }

    if (Number.isNaN(numAmount) || numAmount <= 0) {
      return errorResponse(res, 'Withdrawal amount must be greater than ₹0.', 400);
    }

    await connection.beginTransaction();

    const [accounts] = await connection.query(
      'SELECT account_id, balance FROM bank_accounts WHERE user_id = ? AND is_primary = TRUE FOR UPDATE',
      [userId]
    );

    if (accounts.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Primary bank account not found.', 404);
    }

    const [goals] = await connection.query(
      'SELECT * FROM vault_goals WHERE goal_id = ? AND user_id = ? FOR UPDATE',
      [goalId, userId]
    );

    if (goals.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Savings goal not found.', 404);
    }

    const account = accounts[0];
    const goal = goals[0];
    const currentSaved = parseFloat(goal.saved_amount);
    const targetAmount = parseFloat(goal.target_amount);
    const currentBalance = parseFloat(account.balance);

    if (numAmount > currentSaved) {
      await connection.rollback();
      return errorResponse(
        res,
        `Cannot withdraw ₹${numAmount.toFixed(2)}. Locked savings in this goal: ₹${currentSaved.toFixed(2)}.`,
        400
      );
    }

    const newSaved = parseFloat((currentSaved - numAmount).toFixed(2));
    const newBalance = parseFloat((currentBalance + numAmount).toFixed(2));
    const nextStatus =
      newSaved === 0
        ? goal.status === 'COMPLETED'
          ? 'WITHDRAWN'
          : 'ACTIVE'
        : newSaved >= targetAmount
        ? 'COMPLETED'
        : 'ACTIVE';

    await connection.query('UPDATE bank_accounts SET balance = balance + ? WHERE account_id = ?', [
      numAmount,
      account.account_id
    ]);

    await connection.query(
      'UPDATE vault_goals SET saved_amount = ?, status = ? WHERE goal_id = ?',
      [newSaved, nextStatus, goalId]
    );

    await connection.query(
      `INSERT INTO vault_transactions (goal_id, user_id, txn_type, amount, balance_after, goal_saved_after)
       VALUES (?, ?, 'WITHDRAW', ?, ?, ?)`,
      [goalId, userId, numAmount, newBalance, newSaved]
    );

    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES (?, 'Vault Savings Unlocked', ?, 'SYSTEM')`,
      [userId, `₹${numAmount.toFixed(2)} unlocked from "${goal.goal_name}" back to your available balance.`]
    );

    await connection.commit();

    const [updatedRows] = await pool.query('SELECT * FROM vault_goals WHERE goal_id = ?', [goalId]);

    return successResponse(
      res,
      {
        goal: formatGoalRow(updatedRows[0]),
        new_balance: newBalance
      },
      `₹${numAmount.toFixed(2)} unlocked to your available SmartPay balance!`
    );
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Safely delete a Vault goal only when saved_amount is 0
 */
async function deleteVaultGoal(req, res, next) {
  const connection = await pool.getConnection();
  try {
    await ensureVaultSchema();
    const userId = req.user.user_id;
    const goalId = parseInt(req.params.id, 10);

    if (Number.isNaN(goalId)) {
      return errorResponse(res, 'Invalid savings goal ID.', 400);
    }

    await connection.beginTransaction();

    const [goals] = await connection.query(
      'SELECT goal_id, goal_name, saved_amount FROM vault_goals WHERE goal_id = ? AND user_id = ? FOR UPDATE',
      [goalId, userId]
    );

    if (goals.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Savings goal not found.', 404);
    }

    const goal = goals[0];
    if (parseFloat(goal.saved_amount) > 0) {
      await connection.rollback();
      return errorResponse(
        res,
        `Withdraw your locked ₹${parseFloat(goal.saved_amount).toFixed(2)} from "${goal.goal_name}" before deleting.`,
        400
      );
    }

    await connection.query('DELETE FROM vault_goals WHERE goal_id = ? AND user_id = ?', [goalId, userId]);
    await connection.commit();

    return successResponse(res, null, `Goal "${goal.goal_name}" deleted.`);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getVaultOverview,
  createVaultGoal,
  depositToVaultGoal,
  withdrawFromVaultGoal,
  deleteVaultGoal
};
