import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { AppError, sendError } from '../utils/apiResponse.js';

/**
 * Catch unmatched routes and return the standard 404 envelope.
 */
export function notFoundHandler(req, _res, next) {
  next(
    new AppError(
      404,
      'NOT_FOUND',
      `Route not found: ${req.method} ${req.originalUrl}`
    )
  );
}

/**
 * Centralized Express error handler matching docs/api-contract.md.
 * Never exposes stack traces or internal details in production.
 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Malformed JSON request body
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Malformed JSON payload.',
    });
  }

  // Zod validation error
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'request',
      issue: issue.message,
    }));
    return sendError(res, {
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'One or more fields failed validation.',
      details,
    });
  }

  // Mongoose validation error
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((fieldErr) => ({
      field: fieldErr.path,
      issue: fieldErr.message,
    }));
    return sendError(res, {
      statusCode: 422,
      code: 'VALIDATION_ERROR',
      message: 'One or more fields failed validation.',
      details,
    });
  }

  // Mongoose invalid ObjectId / cast failure
  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid value provided for "${err.path}".`,
    });
  }

  // MongoDB duplicate key error (E11000)
  if (err && err.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    const label = fields.length > 0 ? fields.join(', ') : 'resource';
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_ENTRY',
      message: `A record with that ${label} already exists.`,
    });
  }

  // JWT verification errors
  if (err && err.name === 'TokenExpiredError') {
    return sendError(res, {
      statusCode: 401,
      code: 'TOKEN_EXPIRED',
      message: 'Your session token has expired. Please sign in again.',
    });
  }

  if (err && err.name === 'JsonWebTokenError') {
    return sendError(res, {
      statusCode: 401,
      code: 'UNAUTHORIZED',
      message: 'Invalid authentication token.',
    });
  }

  // Log unexpected error server-side only
  if (env.NODE_ENV !== 'production') {
    console.error('[error]', err);
  } else {
    console.error('[error]', err?.message || 'Unexpected server error');
  }

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message:
      env.NODE_ENV === 'production'
        ? 'An unexpected server error occurred.'
        : err?.message || 'An unexpected server error occurred.',
  });
}
