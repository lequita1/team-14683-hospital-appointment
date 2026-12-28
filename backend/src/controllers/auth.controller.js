import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

const BCRYPT_COST = 12;

function signAccessToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function serializeUser(user) {
  return {
    id: user._id ? user._id.toString() : user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * POST /api/v1/auth/register
 * Public registration ALWAYS assigns role: 'patient' server-side (OWASP ASVS).
 */
export async function register(req, res, next) {
  try {
    const { fullName, email, password } = req.body;

    const existing = await User.findOne({ email }).select('_id').lean();
    if (existing) {
      throw new AppError(
        409,
        'DUPLICATE_ENTRY',
        'An account with this email already exists.'
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

    const user = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'patient', // Forced server-side; public signup can never elevate role.
    });

    const token = signAccessToken(user);

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Account registered successfully.',
      data: {
        token,
        user: serializeUser(user),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/auth/login
 * Uses generic 401 errors so account existence is never leaked.
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.isActive) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
    }

    const token = signAccessToken(user);

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Signed in successfully.',
      data: {
        token,
        user: serializeUser(user),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/auth/logout
 * Stateless Bearer JWT logout: instructs the client to discard the token.
 */
export async function logout(_req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Signed out successfully. Please clear the token on the client.',
    data: null,
  });
}

/**
 * GET /api/v1/auth/me
 * Return the authenticated user profile derived from the verified JWT.
 */
export async function getMe(req, res) {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Authenticated user retrieved.',
    data: {
      user: {
        id: req.user.id,
        fullName: req.user.fullName,
        email: req.user.email,
        role: req.user.role,
        isActive: req.user.isActive,
      },
    },
  });
}
