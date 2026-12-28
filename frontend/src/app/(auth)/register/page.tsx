'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { validateRegisterForm, type FieldErrors } from '@/lib/validation';

type RegisterField = 'fullName' | 'email' | 'password' | 'confirmPassword';

export default function RegisterPage() {
  const router = useRouter();
  const { register, isAuthenticated, isLoading: authLoading } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<RegisterField>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [authLoading, isAuthenticated, router]);

  function clearFieldError(field: RegisterField) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const errors = validateRegisterForm({
      fullName,
      email,
      password,
      confirmPassword,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await register({ fullName, email, password });
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.details && err.details.length > 0) {
          const serverFieldErrors: FieldErrors<RegisterField> = {};
          for (const detail of err.details) {
            if (
              detail.field === 'fullName' ||
              detail.field === 'email' ||
              detail.field === 'password'
            ) {
              serverFieldErrors[detail.field] = detail.issue;
            }
          }
          setFieldErrors(serverFieldErrors);
        }
        setFormError(err.message);
      } else {
        setFormError('Unable to create account right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-4">
      <Card>
        <CardHeader>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
            Patient Registration
          </p>
          <CardTitle id="register-heading">Create your patient account</CardTitle>
          <CardDescription>
            Register using fictional test details only to browse clinicians and
            schedule appointments.
          </CardDescription>
        </CardHeader>

        {formError && (
          <Alert tone="error" title="Registration failed" className="mb-5">
            <p>{formError}</p>
          </Alert>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <Input
            label="Full name"
            type="text"
            name="fullName"
            autoComplete="name"
            placeholder="Alex Rivera"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              clearFieldError('fullName');
            }}
            error={fieldErrors.fullName}
            required
          />

          <Input
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="alex.rivera@example.test"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearFieldError('email');
            }}
            error={fieldErrors.email}
            required
          />

          <Input
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            hint="Use at least 8 characters."
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError('password');
            }}
            error={fieldErrors.password}
            required
          />

          <Input
            label="Confirm password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              clearFieldError('confirmPassword');
            }}
            error={fieldErrors.confirmPassword}
            required
          />

          <Button
            type="submit"
            className="w-full"
            isLoading={submitting}
            loadingText="Creating account..."
          >
            Create Patient Account
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link
            href="/login"
            className="font-semibold text-[#0f4c81] hover:underline"
          >
            Sign in here
          </Link>
        </div>
      </Card>
    </div>
  );
}
