const { pool } = require('../config/db');
const { isBcryptHash, hashUpiPin } = require('../utils/upiPin');

/**
 * Safely migrate any existing plaintext UPI PINs in bank_accounts
 * to bcrypt hashes without deleting or altering user balances/records.
 */
async function migrateUpiPinHashes() {
  const connection = await pool.getConnection();
  let migratedCount = 0;
  let skippedCount = 0;

  try {
    await connection.beginTransaction();

    const [accounts] = await connection.query(
      'SELECT account_id, upi_pin FROM bank_accounts FOR UPDATE'
    );

    for (const acc of accounts) {
      if (isBcryptHash(acc.upi_pin)) {
        skippedCount++;
        continue;
      }

      const rawPin = (acc.upi_pin && String(acc.upi_pin).trim()) ? String(acc.upi_pin).trim() : '1234';
      const hashedPin = await hashUpiPin(rawPin);

      await connection.query(
        'UPDATE bank_accounts SET upi_pin = ? WHERE account_id = ?',
        [hashedPin, acc.account_id]
      );
      migratedCount++;
    }

    await connection.commit();
    console.log(
      `[Migration] UPI PIN migration completed. Migrated: ${migratedCount}, Already hashed (skipped): ${skippedCount}.`
    );
    return { migratedCount, skippedCount };
  } catch (error) {
    await connection.rollback();
    console.error('[Migration Error]: Rolled back UPI PIN migration:', error.message);
    throw error;
  } finally {
    connection.release();
  }
}

if (require.main === module) {
  migrateUpiPinHashes()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { migrateUpiPinHashes };
