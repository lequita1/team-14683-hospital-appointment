'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/api';

export interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
}

export function ProtectedRoute({
  children,
  allowedRoles = ['patient'],
}: ProtectedRouteProps) {
  const {
    user,
    token,
    isLoading,
    isAuthenticated,
    authError,
    retrySessionCheck,
    logout,
  } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const hasPreservedTokenError = Boolean(authError && token && !user);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !hasPreservedTokenError) {
      const search = typeof window !== 'undefined' ? window.location.search : '';
      const fullPath = pathname ? `${pathname}${search}` : '';
      const nextUrl = fullPath ? `?next=${encodeURIComponent(fullPath)}` : '';
      router.replace(`/login${nextUrl}`);
    }
  }, [isLoading, isAuthenticated, hasPreservedTokenError, pathname, router]);

  if (isLoading) {
    return <LoadingState label="Verifying your session..." />;
  }

  if (hasPreservedTokenError && authError) {
    return (
      <Alert
        tone="warning"
        title="Authentication service temporarily unavailable"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => void retrySessionCheck()}
            >
              Retry
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void logout()}
            >
              Sign Out
            </Button>
          </div>
        }
      >
        <p>{authError.message}</p>
        <p className="mt-1 text-xs">
          Your session was preserved so you can retry once the server is
          reachable.
        </p>
      </Alert>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Alert tone="info" title="Sign in required">
        <p>Redirecting you to the patient sign-in page...</p>
        <p className="mt-2">
          <Link href="/login" className="font-semibold text-[#0f4c81] underline">
            Go to Sign In
          </Link>
        </p>
      </Alert>
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <Alert
        tone="error"
        title="Access Denied (403)"
        action={
          <Button variant="outline" size="sm" onClick={() => void logout()}>
            Sign Out
          </Button>
        }
      >
        <p>
          Your account role (<strong>{user.role}</strong>) does not have permission
          to view this patient page.
        </p>
      </Alert>
    );
  }

  return <>{children}</>;
}
