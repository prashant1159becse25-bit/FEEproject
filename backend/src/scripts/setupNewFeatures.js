const { pool } = require('../config/db');
const { pickSimulatedRewardAmount } = require('../utils/rewardPool');

async function setupNewFeatures() {
  const connection = await pool.getConnection();
  try {
    console.log('[Migration] Creating rewards table...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS rewards (
        reward_id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        title VARCHAR(100) NOT NULL DEFAULT 'SmartPay Scratch Card',
        amount DECIMAL(10, 2) NOT NULL,
        is_scratched BOOLEAN NOT NULL DEFAULT FALSE,
        scratched_at TIMESTAMP NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_rewards_user FOREIGN KEY (user_id)
          REFERENCES users (user_id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('[Migration] Creating bill_splits table...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS bill_splits (
        split_id INT AUTO_INCREMENT PRIMARY KEY,
        creator_id INT NOT NULL,
        title VARCHAR(150) NOT NULL,
        total_amount DECIMAL(12, 2) NOT NULL,
        per_person_amount DECIMAL(12, 2) NOT NULL,
        status ENUM('ACTIVE', 'SETTLED') NOT NULL DEFAULT 'ACTIVE',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_bill_splits_creator FOREIGN KEY (creator_id)
          REFERENCES users (user_id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log('[Migration] Creating bill_split_members table...');
    await connection.query(`
      CREATE TABLE IF NOT EXISTS bill_split_members (
        member_id INT AUTO_INCREMENT PRIMARY KEY,
        split_id INT NOT NULL,
        user_id INT NOT NULL,
        share_amount DECIMAL(12, 2) NOT NULL,
        has_paid BOOLEAN NOT NULL DEFAULT FALSE,
        paid_at TIMESTAMP NULL,
        txn_reference VARCHAR(64) NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_split_member UNIQUE (split_id, user_id),
        CONSTRAINT fk_split_members_split FOREIGN KEY (split_id)
          REFERENCES bill_splits (split_id) ON DELETE CASCADE,
        CONSTRAINT fk_split_members_user FOREIGN KEY (user_id)
          REFERENCES users (user_id) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // Seed some initial unscratched reward cards for demo users so they immediately have scratch cards to test!
    const [existingRewards] = await connection.query('SELECT COUNT(*) as count FROM rewards');
    if (existingRewards[0].count === 0) {
      console.log('[Migration] Seeding initial welcome rewards for demo users...');
      // Get all active users
      const [users] = await connection.query('SELECT user_id FROM users');
      for (const u of users) {
        await connection.query(
          `INSERT INTO rewards (user_id, title, amount, is_scratched) 
           VALUES (?, 'Welcome Cashback Reward', ?, FALSE)`,
          [u.user_id, pickSimulatedRewardAmount()] // ₹1, ₹2, ₹3, or ₹5
        );
      }
    }

    console.log('✅ Successfully migrated tables for Rewards & Bill Split!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Migration Error:', err);
    process.exit(1);
  } finally {
    connection.release();
  }
}

setupNewFeatures();
