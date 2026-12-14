const MAX_PAGE_LIMIT = 100;

/**
 * Safely parse a positive integer query parameter.
 * Falls back when missing, non-numeric, zero, or negative, and clamps to max.
 */
function parsePositiveInt(value, fallback, max = null) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }

  const trimmed = String(value).trim();
  if (!/^\d+$/.test(trimmed)) {
    return fallback;
  }

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return fallback;
  }

  if (max !== null && parsed > max) {
    return max;
  }

  return parsed;
}

/**
 * Normalize pagination query inputs (page, limit, offset) safely for SQL LIMIT/OFFSET.
 */
function normalizePagination(
  pageValue,
  limitValue,
  { defaultPage = 1, defaultLimit = 20, maxLimit = MAX_PAGE_LIMIT } = {}
) {
  const page = parsePositiveInt(pageValue, defaultPage);
  const limit = parsePositiveInt(limitValue, defaultLimit, maxLimit);
  const offset = (page - 1) * limit;

  return { page, limit, offset };
}

module.exports = {
  MAX_PAGE_LIMIT,
  parsePositiveInt,
  normalizePagination
};
