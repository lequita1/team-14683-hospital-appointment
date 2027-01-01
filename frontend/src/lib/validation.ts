import type { UserRole } from '@/types/api';

/**
 * Client-side form validation aligned with backend Zod schemas and docs/api-contract.md.
 */

export function getRoleHomePath(role?: UserRole | null): string {
  switch (role) {
    case 'receptionist':
      return '/receptionist';
    case 'clinician':
      return '/clinician';
    default:
      return '/dashboard';
  }
}

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) return 'Email address is required.';
  if (trimmed.length > 254) return 'Email address must not exceed 254 characters.';
  if (!EMAIL_PATTERN.test(trimmed)) return 'Provide a valid email address.';
  return undefined;
}

export function validateLoginForm(values: {
  email: string;
  password: string;
}): FieldErrors<'email' | 'password'> {
  const errors: FieldErrors<'email' | 'password'> = {};
  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length > 128) {
    errors.password = 'Password must not exceed 128 characters.';
  }
  return errors;
}

export function validateRegisterForm(values: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): FieldErrors<'fullName' | 'email' | 'password' | 'confirmPassword'> {
  const errors: FieldErrors<'fullName' | 'email' | 'password' | 'confirmPassword'> = {};
  const trimmedName = values.fullName.trim();

  if (!trimmedName) {
    errors.fullName = 'Full name is required.';
  } else if (trimmedName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (trimmedName.length > 120) {
    errors.fullName = 'Full name must not exceed 120 characters.';
  }

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (values.password.length > 128) {
    errors.password = 'Password must not exceed 128 characters.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function validateReasonText(value: string, maxLength = 300): string | undefined {
  if (value.trim().length > maxLength) {
    return `Please keep this note under ${maxLength} characters.`;
  }
  return undefined;
}

const DISALLOWED_AUTH_REDIRECTS = ['/login', '/register'];

/**
 * Validates post-login redirect paths to prevent open-redirect vulnerabilities.
 * Rejects external URLs, protocol-relative URLs, backslashes, and control characters.
 */
export function getSafeRedirectPath(
  rawNext: string | null | undefined,
  defaultPath = '/dashboard'
): string {
  if (!rawNext) return defaultPath;

  const trimmed = rawNext.trim();
  if (!trimmed) return defaultPath;

  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) {
    return defaultPath;
  }

  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return defaultPath;
  }

  if (/^\/%(?:2f|5c)/i.test(trimmed)) {
    return defaultPath;
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (
      parsed.origin !== 'http://localhost' ||
      !parsed.pathname.startsWith('/') ||
      parsed.pathname.startsWith('//')
    ) {
      return defaultPath;
    }

    if (
      DISALLOWED_AUTH_REDIRECTS.some(
        (route) =>
          parsed.pathname === route || parsed.pathname.startsWith(`${route}/`)
      )
    ) {
      return defaultPath;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return defaultPath;
  }
}
