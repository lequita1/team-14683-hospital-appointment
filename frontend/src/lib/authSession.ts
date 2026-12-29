import { ApiClientError } from '@/lib/api';

export interface AuthSessionError {
  code: string;
  message: string;
}

/**
 * Determines whether an auth hydration failure should wipe the stored JWT
 * (401/403) or preserve the session with a retryable error (network/timeout/5xx).
 */
export function resolveSessionHydrationError(err: unknown): {
  shouldClearSession: boolean;
  authError: AuthSessionError | null;
} {
  if (err instanceof ApiClientError && (err.status === 401 || err.status === 403)) {
    return {
      shouldClearSession: true,
      authError: null,
    };
  }

  if (err instanceof ApiClientError) {
    return {
      shouldClearSession: false,
      authError: {
        code: err.code,
        message: err.message,
      },
    };
  }

  return {
    shouldClearSession: false,
    authError: {
      code: 'NETWORK_ERROR',
      message:
        'Authentication service is temporarily unavailable. Your session has been preserved—please retry.',
    },
  };
}
