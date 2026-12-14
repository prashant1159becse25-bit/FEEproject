const bcrypt = require('bcryptjs');

const PIN_SALT_ROUNDS = 10;
const BCRYPT_HASH_REGEX = /^\$2[aby]\$\d{2}\$.{53}$/;

/**
 * Check whether a stored value is already a valid bcrypt hash.
 */
function isBcryptHash(value) {
  return typeof value === 'string' && BCRYPT_HASH_REGEX.test(value);
}

/**
 * Hash a UPI PIN using bcrypt before database storage.
 */
async function hashUpiPin(pin) {
  const cleanPin = String(pin ?? '').trim();
  if (!cleanPin) {
    throw new Error('UPI PIN cannot be empty.');
  }
  return bcrypt.hash(cleanPin, PIN_SALT_ROUNDS);
}

/**
 * Verify a supplied UPI PIN strictly against the stored bcrypt UPI PIN hash.
 * Login passwords must never be accepted as a fallback for payment authorization.
 */
async function verifyUpiPin(suppliedPin, storedPinHash) {
  const cleanPin = String(suppliedPin ?? '').trim();
  if (!cleanPin) {
    return false;
  }

  if (!isBcryptHash(storedPinHash)) {
    return false;
  }

  return bcrypt.compare(cleanPin, storedPinHash);
}

module.exports = {
  isBcryptHash,
  hashUpiPin,
  verifyUpiPin
};
