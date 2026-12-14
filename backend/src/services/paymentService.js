const { pool } = require('../config/db');
const { verifyUpiPin } = require('../utils/upiPin');
const { pickSimulatedRewardAmount } = require('../utils/rewardPool');

/**
 * Execute Atomic Simulated Payment via MySQL ACID Transaction
 * 
 * @param {Object} params
 * @param {number} params.senderId - user_id of the authenticated sender
 * @param {string|number} params.receiverIdentifier - upi_id, phone, email, or user_id
 * @param {number} params.amount - numeric amount in INR
 * @param {string} params.category - Food, Shopping, Travel, Bills, etc.
 * @param {string} [params.description] - optional payment note
 * @param {string} [params.pin] - 4-digit UPI PIN
 * @param {Object} [params.connection] - optional active transactional MySQL connection
 * @returns {Promise<Object>} Created transaction receipt
 */
async function executePayment({ senderId, receiverIdentifier, amount, category, description, pin, connection: externalConnection = null, skipReceiverNotification = false }) {
  const numAmount = parseFloat(amount);
  
  // 1. Pre-validation
  if (isNaN(numAmount) || numAmount <= 0) {
    const err = new Error('Payment amount must be a positive number greater than zero.');
    err.status = 400;
    throw err;
  }

  if (numAmount > 100000) {
    const err = new Error('Simulated transaction limit is ₹1,00,000.00 per transfer.');
    err.status = 400;
    throw err;
  }

  if (!pin || String(pin).trim() === '') {
    const err = new Error('UPI PIN is required to authorize this payment. (Demo PIN: 1234)');
    err.status = 400;
    throw err;
  }

  const validCategories = [
    'Food', 'Shopping', 'Travel', 'Bills', 
    'Entertainment', 'Education', 'Healthcare', 'Other'
  ];
  const finalCategory = validCategories.includes(category) ? category : 'Other';

  // Acquire dedicated connection unless caller supplied an active transaction connection
  const ownsTransaction = !externalConnection;
  const connection = externalConnection || (await pool.getConnection());

  try {
    // 2. BEGIN TRANSACTION (only if this call owns the transaction)
    if (ownsTransaction) {
      await connection.beginTransaction();
    }

    // 3. Resolve Sender & Receiver Primary Account IDs (unlocked lookup first so
    //    row locks can be acquired strictly in ascending account_id order)
    const [senderLookup] = await connection.query(
      `SELECT account_id
       FROM bank_accounts
       WHERE user_id = ? AND is_primary = TRUE`,
      [senderId]
    );

    if (senderLookup.length === 0) {
      const err = new Error('Sender primary bank account not found.');
      err.status = 404;
      throw err;
    }

    const senderAccountId = senderLookup[0].account_id;

    // 4. Identify Receiver
    // Receiver identifier can be upi_id, phone, email, or user_id
    let receiverQuery = 'SELECT user_id, name, upi_id, email, phone FROM users WHERE ';
    let receiverParams = [];

    if (!isNaN(receiverIdentifier) && String(receiverIdentifier).length < 8) {
      // Looks like user_id
      receiverQuery += 'user_id = ?';
      receiverParams = [parseInt(receiverIdentifier, 10)];
    } else {
      receiverQuery += 'upi_id = ? OR phone = ? OR email = ?';
      receiverParams = [receiverIdentifier, receiverIdentifier, receiverIdentifier];
    }

    const [receivers] = await connection.query(receiverQuery, receiverParams);

    if (receivers.length === 0) {
      const err = new Error(`Recipient "${receiverIdentifier}" was not found.`);
      err.status = 404;
      throw err;
    }

    const receiverUser = receivers[0];

    // 5. Sender cannot send to self
    if (receiverUser.user_id === senderId) {
      const err = new Error('You cannot transfer money to yourself.');
      err.status = 400;
      throw err;
    }

    const [receiverLookup] = await connection.query(
      `SELECT account_id
       FROM bank_accounts
       WHERE user_id = ? AND is_primary = TRUE`,
      [receiverUser.user_id]
    );

    if (receiverLookup.length === 0) {
      const err = new Error('Recipient has no active primary bank account.');
      err.status = 404;
      throw err;
    }

    const receiverAccountId = receiverLookup[0].account_id;

    if (receiverAccountId === senderAccountId) {
      const err = new Error('You cannot transfer money to yourself.');
      err.status = 400;
      throw err;
    }

    // 6. Lock Both Bank Accounts in Deterministic Ascending account_id Order
    //    (reduces deadlock risk when two users transfer to each other concurrently)
    const firstAccountId = Math.min(senderAccountId, receiverAccountId);
    const secondAccountId = Math.max(senderAccountId, receiverAccountId);

    const lockAccountSql = `
      SELECT b.account_id, b.user_id, b.balance, b.bank_name, b.account_number, b.upi_pin
      FROM bank_accounts b
      WHERE b.account_id = ?
      FOR UPDATE
    `;

    const [firstLockedRows] = await connection.query(lockAccountSql, [firstAccountId]);
    const [secondLockedRows] = await connection.query(lockAccountSql, [secondAccountId]);

    const lockedAccounts = [...firstLockedRows, ...secondLockedRows];
    const senderAccount = lockedAccounts.find(
      (acc) => acc.account_id === senderAccountId && acc.user_id === senderId
    );
    const receiverAccount = lockedAccounts.find(
      (acc) => acc.account_id === receiverAccountId && acc.user_id === receiverUser.user_id
    );

    if (!senderAccount) {
      const err = new Error('Sender primary bank account not found.');
      err.status = 404;
      throw err;
    }

    if (!receiverAccount) {
      const err = new Error('Recipient has no active primary bank account.');
      err.status = 404;
      throw err;
    }

    const currentSenderBalance = parseFloat(senderAccount.balance);

    // 7. Verify dedicated UPI PIN hash
    const isPinCorrect = await verifyUpiPin(pin, senderAccount.upi_pin);

    if (!isPinCorrect) {
      if (ownsTransaction) {
        // Record failed transaction for security and DBMS audit when standalone
        await connection.query(
          `INSERT INTO notifications (user_id, title, message, type)
           VALUES (?, 'Payment Declined', ?, 'PAYMENT_FAILED')`,
          [senderId, `Simulated transfer of ₹${numAmount.toFixed(2)} was declined due to incorrect UPI PIN.`]
        );
        await connection.commit(); // commit notification audit
      }

      const err = new Error('Incorrect UPI PIN. Payment declined. Please enter your 4-digit UPI PIN (Demo PIN: 1234).');
      err.status = 400;
      throw err;
    }

    // 8. Check Sufficient Balance under the active FOR UPDATE lock
    if (currentSenderBalance < numAmount) {
      const err = new Error(
        `Insufficient balance. Available: ₹${currentSenderBalance.toFixed(2)}, Required: ₹${numAmount.toFixed(2)}.`
      );
      err.status = 400;
      throw err;
    }

    // 8. Atomically Decrement Sender Balance
    const [senderUpdate] = await connection.query(
      'UPDATE bank_accounts SET balance = balance - ? WHERE account_id = ?',
      [numAmount, senderAccount.account_id]
    );

    if (senderUpdate.affectedRows === 0) {
      throw new Error('Failed to deduct funds from sender account.');
    }

    // 9. Atomically Increment Receiver Balance
    const [receiverUpdate] = await connection.query(
      'UPDATE bank_accounts SET balance = balance + ? WHERE account_id = ?',
      [numAmount, receiverAccount.account_id]
    );

    if (receiverUpdate.affectedRows === 0) {
      throw new Error('Failed to credit funds to receiver account.');
    }

    // 10. Generate Unique Transaction Reference
    // Format: TXN + YYMMDD + HHMMSS + 4 random hex characters
    const now = new Date();
    const datePart = now.toISOString().slice(2, 10).replace(/-/g, '');
    const timePart = now.toTimeString().slice(0, 8).replace(/:/g, '');
    const randPart = Math.random().toString(16).substring(2, 6).toUpperCase();
    const txnReference = `TXN${datePart}${timePart}${randPart}`;

    // 11. Insert Transaction Record
    const [txnResult] = await connection.query(
      `INSERT INTO transactions (
        txn_reference, 
        sender_id, 
        receiver_id, 
        sender_account_id, 
        receiver_account_id, 
        amount, 
        category, 
        description, 
        transaction_type, 
        status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'SEND', 'SUCCESS')`,
      [
        txnReference,
        senderId,
        receiverUser.user_id,
        senderAccount.account_id,
        receiverAccount.account_id,
        numAmount,
        finalCategory,
        description || null
      ]
    );

    const transactionId = txnResult.insertId;

    // 12. Fetch Sender Name for Notifications
    const [senderDetails] = await connection.query(
      'SELECT name FROM users WHERE user_id = ?',
      [senderId]
    );
    const senderName = senderDetails[0]?.name || 'Sender';

    // 13. Insert Notifications (skip receiver alert when caller emits a feature-specific one atomically)
    if (skipReceiverNotification) {
      await connection.query(
        `INSERT INTO notifications (user_id, title, message, type) VALUES (?, 'Payment Sent', ?, 'PAYMENT_SENT')`,
        [
          senderId,
          `₹${numAmount.toFixed(2)} sent to ${receiverUser.name} (${receiverUser.upi_id}) for ${finalCategory}. Ref: ${txnReference}`
        ]
      );
    } else {
      await connection.query(
        `INSERT INTO notifications (user_id, title, message, type) VALUES 
         (?, 'Payment Sent', ?, 'PAYMENT_SENT'),
         (?, 'Money Received', ?, 'PAYMENT_RECEIVED')`,
        [
          senderId,
          `₹${numAmount.toFixed(2)} sent to ${receiverUser.name} (${receiverUser.upi_id}) for ${finalCategory}. Ref: ${txnReference}`,
          receiverUser.user_id,
          `₹${numAmount.toFixed(2)} received from ${senderName} for ${finalCategory}. Ref: ${txnReference}`
        ]
      );
    }

    // 14. Add to contacts if not already present
    await connection.query(
      `INSERT IGNORE INTO contacts (user_id, contact_user_id, nickname) 
       VALUES (?, ?, ?)`,
      [senderId, receiverUser.user_id, receiverUser.name]
    );

    // 14.5 Award a Simulated SmartPay Scratch Card for any payment (₹1, ₹2, ₹3, or ₹5; max ₹5)
    let rewardEarned = null;
    if (numAmount >= 1) {
      const cashbackVal = pickSimulatedRewardAmount();
      const [rewardResult] = await connection.query(
        `INSERT INTO rewards (user_id, title, amount, is_scratched) 
         VALUES (?, 'Simulated SmartPay Cashback Reward', ?, FALSE)`,
        [senderId, cashbackVal]
      );
      rewardEarned = {
        reward_id: rewardResult.insertId,
        amount: cashbackVal,
        title: 'Simulated SmartPay Cashback Reward'
      };
    }

    // 15. COMMIT TRANSACTION (only if this call owns the transaction)
    if (ownsTransaction) {
      await connection.commit();
    }

    const newSenderBalance = currentSenderBalance - numAmount;
    const newReceiverBalance = parseFloat(receiverAccount.balance) + numAmount;

    return {
      transaction_id: transactionId,
      txn_reference: txnReference,
      amount: numAmount,
      category: finalCategory,
      description: description || '',
      status: 'SUCCESS',
      created_at: now.toISOString(),
      reward: rewardEarned,
      sender: {
        user_id: senderId,
        name: senderName,
        remaining_balance: newSenderBalance
      },
      receiver: {
        user_id: receiverUser.user_id,
        name: receiverUser.name,
        upi_id: receiverUser.upi_id
      }
    };
  } catch (error) {
    // 16. ROLLBACK ON ANY ERROR (if this call owns the transaction)
    if (ownsTransaction) {
      await connection.rollback();
    }
    console.error('[Payment Transaction Failed & Rolled Back]:', error.message);
    throw error;
  } finally {
    // Release connection back to pool (only if acquired here)
    if (ownsTransaction) {
      connection.release();
    }
  }
}

module.exports = {
  executePayment
};
