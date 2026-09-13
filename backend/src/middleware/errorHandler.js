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

  // General server error
  return errorResponse(
    res,
    err.message || 'Internal server error occurred.',
    err.status || 500,
    process.env.NODE_ENV === 'development' ? err.stack : null
  );
}

module.exports = errorHandler;
