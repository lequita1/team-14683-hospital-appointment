import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/apiResponse.js';

function extractBearerToken(authHeader) {
  if (!authHeader || typeof authHeader !== 'string') {
    return null;
  }
  const [scheme, token] = authHeader.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return null;
  }
  return token.trim();
}

/**
 * Verify Authorization: Bearer <token> and attach the active user to req.user.
 */
export async function requireAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      throw new AppError(
        401,
        'UNAUTHORIZED',
        'Authentication required. Provide a valid Bearer token.'
      );
    }

    if (!env.JWT_SECRET) {
      throw new AppError(
        500,
        'INTERNAL_ERROR',
        'Server authentication is not configured.'
      );
    }

    const payload = jwt.verify(token, env.JWT_SECRET);
    const userId = payload?.sub;

    if (!userId || !mongoose.isValidObjectId(userId)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid authentication token.');
    }

    const user = await User.findById(userId).select('-passwordHash');
    if (!user || !user.isActive) {
      throw new AppError(
        401,
        'UNAUTHORIZED',
        'Account is inactive or no longer exists.'
      );
    }

    req.user = {
      id: user._id.toString(),
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restrict route access to one or more roles derived from the verified server-side user.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, 'UNAUTHORIZED', 'Authentication required.')
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          'INSUFFICIENT_ROLE',
          'You do not have permission to perform this action.'
        )
      );
    }

    return next();
  };
}
