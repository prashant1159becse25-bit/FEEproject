const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { errorResponse } = require('../utils/response');

const MIN_JWT_SECRET_LENGTH = 16;
const PLACEHOLDER_JWT_SECRETS = new Set([
  'replace_with_a_strong_random_jwt_secret',
  'your_jwt_secret_here',
  'changeme'
]);

/**
 * Retrieve and validate JWT_SECRET from environment configuration.
 * Fails safely if missing, placeholder, or shorter than minimum length.
 */
function getJwtSecret() {
  const rawSecret = process.env.JWT_SECRET;
  const secret = typeof rawSecret === 'string' ? rawSecret.trim() : '';

  if (!secret || PLACEHOLDER_JWT_SECRETS.has(secret) || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `Security configuration error: JWT_SECRET environment variable must be configured (minimum ${MIN_JWT_SECRET_LENGTH} characters).`
    );
  }

  return secret;
}

/**
 * Authenticate JWT Bearer Token
 */
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, 'Authentication required. Please log in.', 401);
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return errorResponse(res, 'Invalid authorization token format.', 401);
    }

    const secret = getJwtSecret();

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return errorResponse(res, 'Session expired. Please log in again.', 401);
      }
      return errorResponse(res, 'Invalid token. Authentication failed.', 401);
    }

    // Verify user still exists in database
    const [rows] = await pool.query(
      'SELECT user_id, name, email, phone, upi_id, role, profile_image FROM users WHERE user_id = ?',
      [decoded.user_id]
    );

    if (rows.length === 0) {
      return errorResponse(res, 'User account no longer exists.', 401);
    }

    req.user = rows[0];
    next();
  } catch (error) {
    console.error('[Auth Middleware Error]:', error.message);
    return errorResponse(res, 'Authentication service error. Please try again.', 500);
  }
}

/**
 * Authorization Guard: Restrict to Admin
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return errorResponse(res, 'Access denied. Administrator privileges required.', 403);
  }
  next();
}

module.exports = {
  authenticateToken,
  requireAdmin,
  getJwtSecret
};
