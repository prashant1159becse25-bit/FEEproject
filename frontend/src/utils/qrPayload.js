const SMARTPAY_ID_REGEX = /^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9.-]{2,}$/;

/**
 * Build a safe SmartPay UPI QR payload without exposing sensitive bank details.
 */
export function buildSmartPayQrPayload({ upiId = '', name = '', amount = '', note = '' }) {
  const params = new URLSearchParams();
  params.set('pa', upiId.trim());
  if (name.trim()) params.set('pn', name.trim());
  params.set('cu', 'INR');
  const numAmount = parseFloat(amount);
  if (!Number.isNaN(numAmount) && numAmount > 0 && numAmount <= 100000) {
    params.set('am', numAmount.toFixed(2));
  }
  params.set('tn', note.trim() || 'SmartPay Instant Payment');
  return `upi://pay?${params.toString()}`;
}

/**
 * Parse and validate a scanned or pasted SmartPay QR payload.
 */
export function parseSmartPayQrPayload(rawValue, currentUserUpi = '') {
  const raw = String(rawValue || '').trim();
  if (!raw) {
    return { valid: false, error: 'Please scan or paste a valid SmartPay QR code.' };
  }

  let upiId = '';
  let name = '';
  let amount = '';
  let note = '';

  const lower = raw.toLowerCase();
  if (lower.startsWith('upi://pay?') || lower.startsWith('smartpay://pay?')) {
    const queryString = raw.slice(raw.indexOf('?') + 1);
    const params = new URLSearchParams(queryString);
    upiId = (params.get('pa') || '').trim().toLowerCase();
    name = (params.get('pn') || '').trim();
    note = (params.get('tn') || '').trim();

    const rawAmount = params.get('am');
    if (rawAmount !== null && rawAmount.trim() !== '') {
      const parsedAmount = parseFloat(rawAmount);
      if (Number.isNaN(parsedAmount) || parsedAmount <= 0 || parsedAmount > 100000) {
        return { valid: false, error: 'QR code contains an invalid payment amount.' };
      }
      amount = parsedAmount.toString();
    }
  } else if (raw.includes('://')) {
    return { valid: false, error: 'Unsupported QR code format. Only SmartPay / UPI payment QRs are supported.' };
  } else {
    upiId = raw.toLowerCase();
  }

  if (!upiId || !SMARTPAY_ID_REGEX.test(upiId)) {
    return { valid: false, error: 'Invalid SmartPay QR payload. No valid recipient SmartPay ID found.' };
  }

  if (currentUserUpi && upiId === currentUserUpi.trim().toLowerCase()) {
    return { valid: false, error: 'You cannot scan and pay your own SmartPay QR code.' };
  }

  return {
    valid: true,
    upiId,
    name,
    amount,
    note
  };
}
