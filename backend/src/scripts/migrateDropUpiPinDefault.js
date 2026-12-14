const { pool } = require('../config/db');

/**
 * Safely and idempotently remove the legacy default value ('1234') from
 * bank_accounts.upi_pin without altering column type, nullability,
 * collation, or existing bcrypt PIN hashes.
 */
async function migrateDropUpiPinDefault() {
  const connection = await pool.getConnection();
  try {
    const [cols] = await connection.query(
      `SELECT COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLLATION_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'bank_accounts'
         AND COLUMN_NAME = 'upi_pin'`
    );

    if (cols.length === 0) {
      throw new Error('Column bank_accounts.upi_pin was not found.');
    }

    const col = cols[0];
    if (col.COLUMN_DEFAULT === null) {
      console.log('[Migration] bank_accounts.upi_pin already has no default value. Skipping.');
      return { status: 'already_clean' };
    }

    // Use ALTER COLUMN ... DROP DEFAULT so type, length, NOT NULL, and collation remain untouched
    await connection.query(
      'ALTER TABLE `bank_accounts` ALTER COLUMN `upi_pin` DROP DEFAULT'
    );

    console.log('[Migration] Successfully removed default value from bank_accounts.upi_pin.');
    return { status: 'dropped_default' };
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  migrateDropUpiPinDefault()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Migration Error]:', err.message);
      process.exit(1);
    });
}

module.exports = { migrateDropUpiPinDefault };
