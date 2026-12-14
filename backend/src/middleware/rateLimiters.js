const rateLimit = require('express-rate-limit');

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const AUTH_RATE_LIMIT_MAX = 20;
const DEFAULT_API_RATE_LIMIT_MAX = 1200;
const MAX_API_RATE_LIMIT_CAP = 10000;

/**
 * Safely parse and validate API_RATE_LIMIT_MAX from environment configuration.
 * Falls back to DEFAULT_API_RATE_LIMIT_MAX when unset or invalid, and caps excessive values.
 */
function parseApiRateLimitMax(rawValue = process.env.API_RATE_LIMIT_MAX) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return DEFAULT_API_RATE_LIMIT_MAX;
  }

  const trimmed = String(rawValue).trim();
  if (!/^\d+$/.test(trimmed)) {
    console.warn('[Rate Limit Config]: Invalid API_RATE_LIMIT_MAX value; falling back to default 1200.');
    return DEFAULT_API_RATE_LIMIT_MAX;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    console.warn('[Rate Limit Config]: Non-positive API_RATE_LIMIT_MAX value; falling back to default 1200.');
    return DEFAULT_API_RATE_LIMIT_MAX;
  }

  if (parsed > MAX_API_RATE_LIMIT_CAP) {
    console.warn(`[Rate Limit Config]: API_RATE_LIMIT_MAX clamped to maximum safe limit ${MAX_API_RATE_LIMIT_CAP}.`);
    return MAX_API_RATE_LIMIT_CAP;
  }

  return parsed;
}

/**
 * Dedicated brute-force limiter for login and registration endpoints.
 * Successful responses (HTTP < 400) do not consume the failed-attempt quota.
 */
function createAuthLimiter(overrides = {}) {
  return rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: AUTH_RATE_LIMIT_MAX,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (_req, res) => res.statusCode < 400,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many failed authentication attempts from this IP. Please try again after 15 minutes.'
    },
    ...overrides
  });
}

/**
 * General API rate limiter for non-login/register routes.
 * Excludes POST /auth/login, POST /auth/register, and GET /health.
 */
function createGeneralApiLimiter(overrides = {}) {
  const maxLimit = overrides.max !== undefined ? overrides.max : parseApiRateLimitMax();

  return rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: maxLimit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) =>
      (req.method === 'GET' && req.path === '/health') ||
      (req.method === 'POST' && (req.path === '/auth/login' || req.path === '/auth/register')),
    message: {
      success: false,
      message: 'Too many requests from this IP, please try again after 15 minutes.'
    },
    ...overrides
  });
}

module.exports = {
  RATE_LIMIT_WINDOW_MS,
  AUTH_RATE_LIMIT_MAX,
  DEFAULT_API_RATE_LIMIT_MAX,
  MAX_API_RATE_LIMIT_CAP,
  parseApiRateLimitMax,
  createAuthLimiter,
  createGeneralApiLimiter
};
