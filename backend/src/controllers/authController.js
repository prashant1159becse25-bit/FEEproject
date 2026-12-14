const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { successResponse, errorResponse } = require('../utils/response');
const { getJwtSecret } = require('../middleware/auth');
const { hashUpiPin } = require('../utils/upiPin');
const { maskAccountNumber } = require('../utils/masking');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

/**
 * Register New Demo User
 */
async function register(req, res, next) {
  const connection = await pool.getConnection();
  try {
    const { name, email, phone, upi_id, password, upi_pin } = req.body;

    // 1. Validation
    if (!name || !email || !phone || !password) {
      return errorResponse(res, 'Name, email, phone, and password are required.', 400);
    }

    if (password.length < 6) {
      return errorResponse(res, 'Password must be at least 6 characters long.', 400);
    }

    // Standardize UPI ID if not explicitly provided
    const cleanUpi = (upi_id && upi_id.trim()) 
      ? (upi_id.includes('@') ? upi_id.trim() : `${upi_id.trim()}@smartpay`)
      : `${email.split('@')[0]}@smartpay`;

    // 2. Check for duplicate credentials
    const [existing] = await connection.query(
      'SELECT email, phone, upi_id FROM users WHERE email = ? OR phone = ? OR upi_id = ?',
      [email.trim().toLowerCase(), phone.trim(), cleanUpi.toLowerCase()]
    );

    if (existing.length > 0) {
      const match = existing[0];
      if (match.email.toLowerCase() === email.trim().toLowerCase()) {
        return errorResponse(res, 'An account with this email already exists.', 409);
      }
      if (match.phone === phone.trim()) {
        return errorResponse(res, 'An account with this phone number already exists.', 409);
      }
      return errorResponse(res, 'This UPI ID is already taken.', 409);
    }

    // 3. Hash Password and Initial UPI PIN
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const initialPin = (upi_pin && String(upi_pin).trim()) ? String(upi_pin).trim() : '1234';
    const upiPinHash = await hashUpiPin(initialPin);

    // 4. Start Transaction to atomically create user, bank account, and welcome note
    await connection.beginTransaction();

    const [userResult] = await connection.query(
      `INSERT INTO users (name, email, phone, upi_id, password_hash, role) 
       VALUES (?, ?, ?, ?, ?, 'user')`,
      [name.trim(), email.trim().toLowerCase(), phone.trim(), cleanUpi.toLowerCase(), passwordHash]
    );

    const userId = userResult.insertId;

    // Generate random demo account number
    const randomAccNum = '50' + Math.floor(100000000000 + Math.random() * 900000000000);
    const initialDeposit = 10000.00; // Demo starting balance

    await connection.query(
      `INSERT INTO bank_accounts (user_id, bank_name, account_number, ifsc_code, balance, is_primary, upi_pin)
       VALUES (?, 'SmartPay Federal Bank', ?, 'SMPY0001001', ?, TRUE, ?)`,
      [userId, randomAccNum, initialDeposit, upiPinHash]
    );

    await connection.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES (?, 'Welcome to SmartPay!', ?, 'SYSTEM')`,
      [userId, `Your demo wallet is created with ₹${initialDeposit.toLocaleString('en-IN')}.00 in simulated funds.`]
    );

    await connection.commit();

    // 5. Generate JWT Token
    const token = jwt.sign(
      { user_id: userId, email: email.trim().toLowerCase(), role: 'user' },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRES_IN }
    );

    return successResponse(res, {
      token,
      user: {
        user_id: userId,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        upi_id: cleanUpi.toLowerCase(),
        role: 'user',
        balance: initialDeposit
      }
    }, 'User registered successfully!', 201);
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

/**
 * Login User
 */
async function login(req, res, next) {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return errorResponse(res, 'Email/Phone/UPI ID and password are required.', 400);
    }

    const cleanIdentifier = identifier.trim().toLowerCase();

    // Search user by email, phone, or upi_id
    const [users] = await pool.query(
      `SELECT u.user_id, u.name, u.email, u.phone, u.upi_id, u.password_hash, u.profile_image, u.role,
              b.balance, b.bank_name, b.account_number
       FROM users u
       LEFT JOIN bank_accounts b ON u.user_id = b.user_id AND b.is_primary = TRUE
       WHERE LOWER(u.email) = ? OR u.phone = ? OR LOWER(u.upi_id) = ?`,
      [cleanIdentifier, identifier.trim(), cleanIdentifier]
    );

    if (users.length === 0) {
      return errorResponse(res, 'Invalid credentials. Please check your username/password.', 401);
    }

    const user = users[0];

    // Verify Password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return errorResponse(res, 'Invalid credentials. Please check your username/password.', 401);
    }

    // Generate JWT Token
    const token = jwt.sign(
      { user_id: user.user_id, email: user.email, role: user.role },
      getJwtSecret(),
      { expiresIn: JWT_EXPIRES_IN }
    );

    const maskedAccount = user.account_number ? maskAccountNumber(user.account_number) : null;

    return successResponse(res, {
      token,
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        upi_id: user.upi_id,
        profile_image: user.profile_image,
        role: user.role,
        balance: parseFloat(user.balance || 0),
        bank_name: user.bank_name,
        account_number: maskedAccount,
        masked_account_number: maskedAccount
      }
    }, 'Logged in successfully!');
  } catch (error) {
    next(error);
  }
}

/**
 * Get Authenticated User Details with Fresh Balance
 */
async function getMe(req, res, next) {
  try {
    const [users] = await pool.query(
      `SELECT u.user_id, u.name, u.email, u.phone, u.upi_id, u.profile_image, u.role, u.created_at,
              b.account_id, b.balance, b.bank_name, b.account_number, b.ifsc_code
       FROM users u
       LEFT JOIN bank_accounts b ON u.user_id = b.user_id AND b.is_primary = TRUE
       WHERE u.user_id = ?`,
      [req.user.user_id]
    );

    if (users.length === 0) {
      return errorResponse(res, 'User not found.', 404);
    }

    const user = users[0];
    const maskedAccount = user.account_number ? maskAccountNumber(user.account_number) : null;
    return successResponse(res, {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      upi_id: user.upi_id,
      profile_image: user.profile_image,
      role: user.role,
      created_at: user.created_at,
      account: {
        account_id: user.account_id,
        balance: parseFloat(user.balance || 0),
        bank_name: user.bank_name,
        account_number: maskedAccount,
        masked_account_number: maskedAccount,
        ifsc_code: user.ifsc_code
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update User Profile
 */
async function updateProfile(req, res, next) {
  try {
    const { name, profile_image } = req.body;
    const updates = [];
    const params = [];

    if (name && name.trim()) {
      updates.push('name = ?');
      params.push(name.trim());
    }

    if (profile_image !== undefined) {
      updates.push('profile_image = ?');
      params.push(profile_image);
    }

    if (updates.length === 0) {
      return errorResponse(res, 'No update fields provided.', 400);
    }

    params.push(req.user.user_id);
    await pool.query(
      `UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`,
      params
    );

    return successResponse(res, null, 'Profile updated successfully.');
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  getMe,
  updateProfile
};
