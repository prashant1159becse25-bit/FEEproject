/**
 * Standardized API Response Utilities
 */

const successResponse = (res, data = null, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
};

const errorResponse = (res, message = 'An error occurred', statusCode = 400, details = null) => {
  const payload = {
    success: false,
    message
  };

  if (details && process.env.NODE_ENV === 'development') {
    payload.details = details;
  }

  return res.status(statusCode).json(payload);
};

module.exports = {
  successResponse,
  errorResponse
};
