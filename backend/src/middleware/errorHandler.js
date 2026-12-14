const { errorResponse } = require('../utils/response');

function errorHandler(err, req, res, next) {
  console.error('[Error Handler]:', err);

  // MySQL Duplicate Entry error
  if (err.code === 'ER_DUP_ENTRY') {
    let field = 'record';
    if (err.message.includes('email')) field = 'Email address';
    else if (err.message.includes('phone')) field = 'Phone number';
    else if (err.message.includes('upi_id')) field = 'UPI ID';
    else if (err.message.includes('account_number')) field = 'Account number';
    return errorResponse(res, `A duplicate ${field} already exists.`, 409);
  }

  // MySQL Check Constraint Violation
  if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return errorResponse(res, 'Database validation constraint violated. Please verify transaction amount and balance.', 400);
  }

  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600
    ? err.status
    : 500;
  const isDevelopment = process.env.NODE_ENV === 'development';

  // Never expose internal server errors or stack traces in non-development environments
  if (status >= 500) {
    return errorResponse(
      res,
      isDevelopment ? (err.message || 'Internal server error occurred.') : 'Internal server error occurred.',
      status,
      isDevelopment ? err.stack : null
    );
  }

  // Preserve intentional 4xx client-facing validation and authorization messages
  return errorResponse(
    res,
    err.message || 'Request could not be processed.',
    status,
    isDevelopment ? err.stack : null
  );
}

module.exports = errorHandler;
