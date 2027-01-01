import dotenv from 'dotenv';

dotenv.config();

const PLACEHOLDER_SECRETS = new Set([
  '<replace_with_strong_random_secret>',
  'changeme',
  'secret',
]);

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number.parseInt(process.env.PORT || '5000', 10),
  MONGODB_URI: process.env.MONGODB_URI || '',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
  REMINDER_PROVIDER_MODE: process.env.REMINDER_PROVIDER_MODE || 'sandbox',
  CLINIC_UTC_OFFSET_MINUTES: Number(process.env.CLINIC_UTC_OFFSET_MINUTES || '480'),
  SEED_DEFAULT_PASSWORD: process.env.SEED_DEFAULT_PASSWORD || '',
};

/**
 * Validate required runtime environment variables before starting the server.
 * Kept as an explicit function so modules can be syntax-checked or imported safely.
 */
export function validateEnv() {
  const missing = [];

  if (!env.MONGODB_URI || env.MONGODB_URI.includes('<username>')) {
    missing.push('MONGODB_URI');
  }

  if (!env.JWT_SECRET || PLACEHOLDER_SECRETS.has(env.JWT_SECRET.trim())) {
    missing.push('JWT_SECRET');
  }

  if (!Number.isInteger(env.PORT) || env.PORT <= 0 || env.PORT > 65535) {
    throw new Error(
      `Invalid PORT value "${process.env.PORT}". Provide an integer between 1 and 65535.`
    );
  }

  if (
    !Number.isInteger(env.CLINIC_UTC_OFFSET_MINUTES) ||
    env.CLINIC_UTC_OFFSET_MINUTES < -720 ||
    env.CLINIC_UTC_OFFSET_MINUTES > 840
  ) {
    throw new Error(
      'CLINIC_UTC_OFFSET_MINUTES must be an integer between -720 and 840.'
    );
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing or placeholder required environment variables: ${missing.join(
        ', '
      )}. Copy backend/.env.example to backend/.env and supply local values.`
    );
  }

  if (env.NODE_ENV === 'production' && env.JWT_SECRET.length < 32) {
    throw new Error(
      'JWT_SECRET must be at least 32 characters long when NODE_ENV is "production".'
    );
  }
}

export function getCorsOrigins() {
  return env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}
