'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError, isMockFallbackEnabled } from '@/lib/api';
import {
  getRoleHomePath,
  getSafeRedirectPath,
  validateLoginForm,
  type FieldErrors,
} from '@/lib/validation';

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login, isAuthenticated, isLoading: authLoading, enterDemoSession } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<'email' | 'password'>>({});
  const [formError, setFormError] = useState<{ code?: string; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const rawNextParam = searchParams.get('next');
  const nextPath = getSafeRedirectPath(rawNextParam, getRoleHomePath(user?.role));

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace(nextPath);
    }
  }, [authLoading, isAuthenticated, nextPath, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validateLoginForm({ email, password });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const signedInUser = await login({ email, password });
      const destination = getSafeRedirectPath(
        rawNextParam,
        getRoleHomePath(signedInUser.role)
      );
      router.push(destination);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.details && err.details.length > 0) {
          const nextFieldErrors: FieldErrors<'email' | 'password'> = {};
          for (const detail of err.details) {
            if (detail.field === 'email' || detail.field === 'password') {
              nextFieldErrors[detail.field] = detail.issue;
            }
          }
          setFieldErrors(nextFieldErrors);
        }
        setFormError({ code: err.code, message: err.message });
      } else {
        setFormError({
          code: 'UNKNOWN_ERROR',
          message: 'Unable to sign in right now. Please try again.',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleDemoAccess() {
    enterDemoSession();
    router.push(nextPath);
  }

  const isNetworkFailure =
    formError?.code === 'NETWORK_ERROR' || formError?.code === 'REQUEST_TIMEOUT';
  const showDemoOption = isNetworkFailure && isMockFallbackEnabled();

  return (
    <div className="mx-auto max-w-md py-4">
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
            Patient Portal
          </p>
          <CardTitle id="login-heading">Sign in to your account</CardTitle>
          <CardDescription>
            Access your appointments, search clinicians, and book available time
            slots.
          </CardDescription>
        </CardHeader>

        {formError && (
          <Alert
            tone="error"
            title="Sign-in unsuccessful"
            className="mb-5"
            action={
              showDemoOption ? (
                <Button variant="outline" size="sm" onClick={handleDemoAccess}>
                  Use Demo Patient
                </Button>
              ) : undefined
            }
          >
            <p>{formError.message}</p>
            {showDemoOption && (
              <p className="mt-1 text-xs">
                Backend API is offline. You can preview the patient portal with
                fictional test data using Demo Patient mode.
              </p>
            )}
          </Alert>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="alex.patient@example.test"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
            error={fieldErrors.email}
            required
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }
            }}
            error={fieldErrors.password}
            required
          />

          <Button
            type="submit"
            className="w-full"
            isLoading={submitting}
            loadingText="Signing in..."
          >
            Sign In
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600">
          New patient?{' '}
          <Link
            href="/register"
            className="font-semibold text-[#0f4c81] hover:underline"
          >
            Create a patient account
          </Link>
        </div>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md py-4 text-sm text-slate-600">
          Loading sign-in form...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
