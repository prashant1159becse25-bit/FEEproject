const { pool } = require('../config/db');
const bcrypt = require('bcryptjs');
const { executePayment } = require('../services/paymentService');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Create a new Bill Split session with friends
 */
async function createSplit(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const creatorId = req.user.user_id;
    const { title, total_amount, member_ids, pin } = req.body;

    if (!title || String(title).trim() === '') {
      return errorResponse(res, 'Please provide a title or purpose for this bill split.', 400);
    }

    const numTotal = parseFloat(total_amount);
    if (isNaN(numTotal) || numTotal <= 0) {
      return errorResponse(res, 'Total bill amount must be greater than zero.', 400);
    }

    if (!Array.isArray(member_ids) || member_ids.length === 0) {
      return errorResponse(res, 'Please select at least one friend to split with.', 400);
    }

    if (!pin || String(pin).trim() === '') {
      return errorResponse(res, '4-digit UPI PIN is required to authorize this bill split. (Demo PIN: 1234)', 400);
    }

    // Filter out creatorId if mistakenly included in member_ids
    const validMemberIds = [...new Set(member_ids.map(id => parseInt(id, 10)).filter(id => id && id !== creatorId))];

    if (validMemberIds.length === 0) {
      return errorResponse(res, 'Please select at least one valid friend.', 400);
    }

    // Total participants = friends + creator
    const totalPeople = validMemberIds.length + 1;
    const perPersonAmount = parseFloat((numTotal / totalPeople).toFixed(2));

    await connection.beginTransaction();

    // 0. Verify Creator's UPI PIN
    const [creatorAccounts] = await connection.query(
      `SELECT b.account_id, b.balance, b.upi_pin, u.password_hash 
       FROM bank_accounts b
       JOIN users u ON b.user_id = u.user_id
       WHERE b.user_id = ? AND b.is_primary = TRUE 
       FOR UPDATE`,
      [creatorId]
    );

    if (creatorAccounts.length === 0) {
      await connection.rollback();
      return errorResponse(res, 'Primary bank account not found.', 404);
    }

    const creatorAccount = creatorAccounts[0];
    const suppliedPin = String(pin).trim();
    const isPinCorrect = (suppliedPin === creatorAccount.upi_pin) || 
                         (await bcrypt.compare(suppliedPin, creatorAccount.password_hash));

    if (!isPinCorrect) {
      await connection.rollback();
      return errorResponse(res, 'Incorrect UPI PIN. Please enter your 4-digit UPI PIN (Demo PIN: 1234).', 401);
    }

    // 1. Insert into bill_splits
    const [splitResult] = await connection.query(
      `INSERT INTO bill_splits (creator_id, title, total_amount, per_person_amount, status)
       VALUES (?, ?, ?, ?, 'ACTIVE')`,
      [creatorId, title.trim(), numTotal, perPersonAmount]
    );

    const splitId = splitResult.insertId;

    // 2. Fetch Creator Name for notifications
    const [creatorRows] = await connection.query('SELECT name FROM users WHERE user_id = ?', [creatorId]);
    const creatorName = creatorRows[0]?.name || 'A friend';

    // 3. Insert Creator as Paid Member
    await connection.query(
      `INSERT INTO bill_split_members (split_id, user_id, share_amount, has_paid, paid_at)
       VALUES (?, ?, ?, TRUE, NOW())`,
      [splitId, creatorId, perPersonAmount]
    );

    // 4. Insert each friend as Unpaid Member & notify them
    for (const memberId of validMemberIds) {
      await connection.query(
        `INSERT INTO bill_split_members (split_id, user_id, share_amount, has_paid)
         VALUES (?, ?, ?, FALSE)`,
        [splitId, memberId, perPersonAmount]
      );

      await connection.query(
        `INSERT INTO notifications (user_id, title, message, type)
         VALUES (?, 'Bill Split Request', ?, 'SYSTEM')`,
        [
          memberId,
          `${creatorName} added you to split "₹${numTotal.toFixed(2)} - ${title.trim()}". Your share is ₹${perPersonAmount.toFixed(2)}.`
        ]
      );
    }

    // 5. Award a Google Pay Scratch Card to creator for splitting the bill
    const cashbackVal = Math.floor(Math.random() * 21) + 5; // ₹5 to ₹25
    const [rewardResult] = await connection.query(
      `INSERT INTO rewards (user_id, title, amount, is_scratched) 
       VALUES (?, 'Bill Split Bonus Reward', ?, FALSE)`,
      [creatorId, cashbackVal]
    );

    await connection.commit();

    return successResponse(res, {
      split_id: splitId,
      title: title.trim(),
      total_amount: numTotal,
      per_person_amount: perPersonAmount,
      total_members: totalPeople,
      reward: {
        reward_id: rewardResult.insertId,
        amount: cashbackVal,
        title: 'Bill Split Bonus Reward'
      }
    }, `Split bill "${title}" created successfully! ₹${perPersonAmount.toFixed(2)} requested from each friend.`);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Get all active and settled splits involving the current user
 */
async function getSplits(req, res, next) {
  try {
    const userId = req.user.user_id;

    // Find all splits where user is creator or member
    const [splits] = await pool.query(
      `SELECT DISTINCT s.split_id, s.creator_id, s.title, s.total_amount, 
              s.per_person_amount, s.status, s.created_at,
              u.name as creator_name, u.upi_id as creator_upi
       FROM bill_splits s
       JOIN users u ON s.creator_id = u.user_id
       LEFT JOIN bill_split_members m ON s.split_id = m.split_id
       WHERE s.creator_id = ? OR m.user_id = ?
       ORDER BY s.created_at DESC`,
      [userId, userId]
    );

    // Fetch members for each split
    const result = [];
    for (const split of splits) {
      const [members] = await pool.query(
        `SELECT m.member_id, m.user_id, m.share_amount, m.has_paid, m.paid_at, m.txn_reference,
                u.name, u.upi_id, u.phone, u.email
         FROM bill_split_members m
         JOIN users u ON m.user_id = u.user_id
         WHERE m.split_id = ?
         ORDER BY (m.user_id = ?) DESC, m.created_at ASC`,
        [split.split_id, split.creator_id]
      );

      const isCreator = split.creator_id === userId;
      const myMembership = members.find(m => m.user_id === userId);
      const paidCount = members.filter(m => m.has_paid).length;

      result.push({
        split_id: split.split_id,
        title: split.title,
        total_amount: parseFloat(split.total_amount),
        per_person_amount: parseFloat(split.per_person_amount),
        status: split.status,
        created_at: split.created_at,
        creator: {
          user_id: split.creator_id,
          name: split.creator_name,
          upi_id: split.creator_upi
        },
        is_creator: isCreator,
        my_status: myMembership ? {
          share_amount: parseFloat(myMembership.share_amount),
          has_paid: Boolean(myMembership.has_paid),
          paid_at: myMembership.paid_at
        } : null,
        members_count: members.length,
        paid_count: paidCount,
        progress_percentage: Math.round((paidCount / members.length) * 100),
        members: members.map(m => ({
          member_id: m.member_id,
          user_id: m.user_id,
          name: m.name,
          upi_id: m.upi_id,
          phone: m.phone,
          share_amount: parseFloat(m.share_amount),
          has_paid: Boolean(m.has_paid),
          paid_at: m.paid_at,
          is_creator: m.user_id === split.creator_id
        }))
      });
    }

    return successResponse(res, result);
  } catch (error) {
    next(error);
  }
}

/**
 * Settle user's pending share of a bill split
 */
async function settleShare(req, res, next) {
  try {
    const userId = req.user.user_id;
    const splitId = parseInt(req.params.id, 10);
    const { pin } = req.body;

    if (!pin) {
      return errorResponse(res, 'UPI PIN is required to settle this share. (Demo PIN: 1234)', 400);
    }

    // 1. Verify split and user's pending share
    const [members] = await pool.query(
      `SELECT m.member_id, m.share_amount, m.has_paid, 
              s.split_id, s.creator_id, s.title, u.upi_id as creator_upi, u.name as creator_name
       FROM bill_split_members m
       JOIN bill_splits s ON m.split_id = s.split_id
       JOIN users u ON s.creator_id = u.user_id
       WHERE m.split_id = ? AND m.user_id = ?`,
      [splitId, userId]
    );

    if (members.length === 0) {
      return errorResponse(res, 'You are not part of this bill split.', 404);
    }

    const membership = members[0];

    if (membership.has_paid) {
      return errorResponse(res, 'You have already paid your share for this bill.', 400);
    }

    if (membership.creator_id === userId) {
      return errorResponse(res, 'You created this bill and do not owe money to yourself.', 400);
    }

    // 2. Perform ACID payment to the split creator using paymentService
    const paymentResult = await executePayment({
      senderId: userId,
      receiverIdentifier: membership.creator_id,
      amount: parseFloat(membership.share_amount),
      category: 'Bills',
      description: `Settlement for: ${membership.title}`,
      pin: pin
    });

    // 3. Mark member as paid
    await pool.query(
      `UPDATE bill_split_members 
       SET has_paid = TRUE, paid_at = NOW(), txn_reference = ? 
       WHERE member_id = ?`,
      [paymentResult.txn_reference, membership.member_id]
    );

    // 4. Check if all members have paid
    const [unpaid] = await pool.query(
      `SELECT COUNT(*) as count FROM bill_split_members WHERE split_id = ? AND has_paid = FALSE`,
      [splitId]
    );

    let isFullySettled = false;
    if (unpaid[0].count === 0) {
      await pool.query(`UPDATE bill_splits SET status = 'SETTLED' WHERE split_id = ?`, [splitId]);
      isFullySettled = true;
    }

    // 5. Notify creator
    const [userRow] = await pool.query('SELECT name FROM users WHERE user_id = ?', [userId]);
    const userName = userRow[0]?.name || 'Friend';

    await pool.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES (?, 'Bill Share Paid', ?, 'PAYMENT_RECEIVED')`,
      [
        membership.creator_id,
        `${userName} paid ₹${parseFloat(membership.share_amount).toFixed(2)} for "${membership.title}". Ref: ${paymentResult.txn_reference}`
      ]
    );

    return successResponse(res, {
      split_id: splitId,
      has_paid: true,
      amount_paid: parseFloat(membership.share_amount),
      is_fully_settled: isFullySettled,
      payment: paymentResult
    }, `Successfully paid ₹${parseFloat(membership.share_amount).toFixed(2)} share to ${membership.creator_name}!`);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createSplit,
  getSplits,
  settleShare
};
