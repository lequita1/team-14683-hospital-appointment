/**
 * Application-level error carrying HTTP status, contract error code, and optional details.
 */
export class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

/**
 * Send a success response matching docs/api-contract.md.
 */
export function sendSuccess(
  res,
  { statusCode = 200, data = null, message = undefined, meta = undefined } = {}
) {
  const payload = {
    success: true,
    data,
  };

  if (message !== undefined) {
    payload.message = message;
  }

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
}

/**
 * Send an error response matching docs/api-contract.md.
 */
export function sendError(
  res,
  {
    statusCode = 500,
    code = 'INTERNAL_ERROR',
    message = 'An unexpected error occurred.',
    details = undefined,
  } = {}
) {
  const error = { code, message };

  if (details !== undefined && details.length > 0) {
    error.details = details;
  }

  return res.status(statusCode).json({
    success: false,
    error,
  });
}
