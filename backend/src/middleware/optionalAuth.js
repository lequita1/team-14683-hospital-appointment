import { requireAuth } from './auth.js';

export function optionalAuth(req, res, next) {
  if (!req.headers.authorization) {
    return next();
  }

  return requireAuth(req, res, next);
}
