import { z } from 'zod';
import { AppError } from '../utils/apiResponse.js';

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    issue: issue.message,
  }));
}

/**
 * Reusable Zod request validation middleware for body, query, and params.
 * Parsed results are attached to req.validated; req.body is also updated when present.
 */
export function validate(schemas = {}) {
  return (req, _res, next) => {
    const details = [];
    const validated = {};

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues));
      } else {
        validated.body = result.data;
        req.body = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues));
      } else {
        validated.query = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues));
      } else {
        validated.params = result.data;
      }
    }

    if (details.length > 0) {
      return next(
        new AppError(
          422,
          'VALIDATION_ERROR',
          'One or more fields failed validation.',
          details
        )
      );
    }

    req.validated = validated;
    return next();
  };
}

export { z };
