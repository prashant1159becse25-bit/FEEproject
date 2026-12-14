/**
 * Mask a bank account number consistently, revealing at most the last 4 digits.
 */
function maskAccountNumber(accountNumber) {
  const clean = String(accountNumber || '').trim();
  if (!clean) return '••••';
  const last4 = clean.slice(-4);
  return `•••• •••• ${last4}`;
}

module.exports = {
  maskAccountNumber
};
