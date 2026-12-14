const { pool } = require('../config/db');

/**
 * Safely add UNIQUE constraint uq_feedback_user_txn (user_id, transaction_id)
 * on the existing feedback table without deleting or resetting user data.
 */
async function migrateFeedbackUniqueKey() {
  const connection = await pool.getConnection();
  try {
    // 1. Check if constraint/index already exists
    const [existingIdx] = await connection.query(
      `SELECT INDEX_NAME
       FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'feedback'
         AND INDEX_NAME = 'uq_feedback_user_txn'`
    );

    if (existingIdx.length > 0) {
      console.log('[Migration] uq_feedback_user_txn already exists on feedback table. Skipping.');
      return { status: 'already_exists' };
    }

    // 2. Safety check: abort if duplicate (user_id, transaction_id) rows exist
    const [dups] = await connection.query(
      `SELECT user_id, transaction_id, COUNT(*) AS cnt
       FROM feedback
       WHERE transaction_id IS NOT NULL
       GROUP BY user_id, transaction_id
       HAVING COUNT(*) > 1`
    );

    if (dups.length > 0) {
      throw new Error(
        `Cannot add UNIQUE constraint: found ${dups.length} duplicate (user_id, transaction_id) pair(s) in feedback.`
      );
    }

    // 3. Apply constraint safely without modifying existing rows
    await connection.query(
      'ALTER TABLE `feedback` ADD CONSTRAINT `uq_feedback_user_txn` UNIQUE (`user_id`, `transaction_id`)'
    );

    console.log('[Migration] Successfully added UNIQUE constraint uq_feedback_user_txn on feedback(user_id, transaction_id).');
    return { status: 'added' };
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  migrateFeedbackUniqueKey()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration Error]:', err.message);
      process.exit(1);
    });
}

module.exports = { migrateFeedbackUniqueKey };
