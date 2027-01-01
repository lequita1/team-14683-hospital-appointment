import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ApiClientError,
  apiRequest,
  isMockFallbackEnabled,
  shouldFallbackToMock,
} from '@/lib/api';
import { getNextTabIndex, partitionAppointments } from '@/lib/appointments';
import { resolveSessionHydrationError } from '@/lib/authSession';
import {
  formatDateKeyLabel,
  formatTimeRange,
  isFutureIso,
  toLocalDateKey,
} from '@/lib/date';
import {
  getMockAppointments,
  getMockClinicians,
  paginateItems,
  resetMockStore,
} from '@/lib/mockData';
import {
  getSafeRedirectPath,
  validateLoginForm,
  validateReasonText,
  validateRegisterForm,
} from '@/lib/validation';
import {
  bookAppointment,
  cancelAppointment,
  listMyAppointments,
  rescheduleAppointment,
} from '@/services/appointment.service';
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  registerPatient,
} from '@/services/auth.service';
import {
  getClinicianById,
  listClinicians,
  listClinicianSlots,
  listSpecialties,
} from '@/services/clinician.service';
import type { Appointment } from '@/types/api';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readSrc(relativePath: string): string {
  return readFileSync(path.resolve(__dirname, '../src', relativePath), 'utf8');
}

function mockJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeAppointment(
  overrides: Partial<Appointment> & { id: string; startAt: string }
): Appointment {
  return {
    patientId: 'p1',
    clinicianId: 'c1',
    slotId: `slot-${overrides.id}`,
    endAt: overrides.startAt,
    status: 'booked',
    statusHistory: [],
    createdAt: overrides.startAt,
    updatedAt: overrides.startAt,
    ...overrides,
  };
}

describe('Validation helpers & redirect safety', () => {
  it('flags invalid login email and empty password', () => {
    const errors = validateLoginForm({ email: 'not-an-email', password: '' });
    assert.equal(errors.email, 'Provide a valid email address.');
    assert.equal(errors.password, 'Password is required.');
  });

  it('validates registration fields including password length and match', () => {
    const errors = validateRegisterForm({
      fullName: 'A',
      email: 'alex@example.test',
      password: 'short',
      confirmPassword: 'different',
    });
    assert.equal(errors.fullName, 'Full name must be at least 2 characters.');
    assert.equal(errors.email, undefined);
    assert.equal(errors.password, 'Password must be at least 8 characters.');
    assert.equal(errors.confirmPassword, 'Passwords do not match.');
  });

  it('accepts valid registration inputs and rejects overly long visit reasons', () => {
    const valid = validateRegisterForm({
      fullName: 'Alex Rivera',
      email: 'alex.rivera@example.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    assert.deepEqual(valid, {});
    assert.ok(validateReasonText('x'.repeat(301), 300));
    assert.equal(validateReasonText('Routine checkup', 300), undefined);
  });

  it('allows safe internal redirect destinations and rejects unsafe URLs', () => {
    assert.equal(getSafeRedirectPath('/dashboard'), '/dashboard');
    assert.equal(
      getSafeRedirectPath('/book?clinicianId=123&slotId=456'),
      '/book?clinicianId=123&slotId=456'
    );
    assert.equal(getSafeRedirectPath('/appointments#upcoming'), '/appointments#upcoming');

    assert.equal(getSafeRedirectPath(null), '/dashboard');
    assert.equal(getSafeRedirectPath('   '), '/dashboard');
    assert.equal(getSafeRedirectPath('https://evil.example.com/phish'), '/dashboard');
    assert.equal(getSafeRedirectPath('//evil.example.com'), '/dashboard');
    assert.equal(getSafeRedirectPath(' //evil.example.com'), '/dashboard');
    assert.equal(getSafeRedirectPath('/\\evil.example.com'), '/dashboard');
    assert.equal(getSafeRedirectPath('/%2fevil.example.com'), '/dashboard');
    assert.equal(getSafeRedirectPath('/%5cevil.example.com'), '/dashboard');
    assert.equal(getSafeRedirectPath('javascript:alert(1)'), '/dashboard');
    assert.equal(getSafeRedirectPath('/dashboard\n//evil.com'), '/dashboard');
    assert.equal(getSafeRedirectPath('/login'), '/dashboard');
    assert.equal(getSafeRedirectPath('/register?foo=bar'), '/dashboard');
  });
});

describe('Date helpers', () => {
  it('formats dates and identifies future timestamps', () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const past = new Date(Date.now() - 86_400_000).toISOString();

    assert.equal(isFutureIso(future), true);
    assert.equal(isFutureIso(past), false);
    assert.match(toLocalDateKey(future), /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(formatDateKeyLabel(toLocalDateKey(future)).length > 0);
    assert.ok(formatTimeRange(future, future).includes('–'));
  });
});

describe('Auth service & session hydration behavior', () => {
  it('sends register payload without role and returns token + user', async () => {
    const originalFetch = globalThis.fetch;
    let capturedBody: Record<string, unknown> = {};

    globalThis.fetch = async (_input, init) => {
      capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return mockJsonResponse(201, {
        success: true,
        message: 'Account registered successfully.',
        data: {
          token: 'test-jwt-token',
          user: {
            id: 'u1',
            fullName: 'Alex Rivera',
            email: 'alex.rivera@example.test',
            role: 'patient',
            isActive: true,
          },
        },
      });
    };

    try {
      const payload = await registerPatient({
        fullName: ' Alex Rivera ',
        email: 'ALEX.RIVERA@example.test',
        password: 'Password123!',
      });
      assert.equal(payload.user.role, 'patient');
      assert.equal(capturedBody.role, undefined);
      assert.equal(capturedBody.email, 'alex.rivera@example.test');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('handles 401 unauthorized, fetchCurrentUser, and logout', async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () =>
      mockJsonResponse(401, {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid email or password.',
        },
      });

    try {
      await assert.rejects(
        () => loginUser({ email: 'a@example.test', password: 'wrong' }),
        (err: unknown) =>
          err instanceof ApiClientError &&
          err.status === 401 &&
          err.code === 'UNAUTHORIZED'
      );

      let authHeader: string | null = null;
      globalThis.fetch = async (_input, init) => {
        const headers = new Headers(init?.headers);
        authHeader = headers.get('Authorization');
        return mockJsonResponse(200, {
          success: true,
          data: {
            user: {
              id: 'u1',
              fullName: 'Alex Rivera',
              email: 'alex@example.test',
              role: 'patient',
              isActive: true,
            },
          },
        });
      };

      const me = await fetchCurrentUser('jwt-123');
      assert.equal(authHeader, 'Bearer jwt-123');
      assert.equal(me.user.email, 'alex@example.test');

      globalThis.fetch = async () =>
        mockJsonResponse(200, { success: true, data: null });
      await logoutUser('jwt-123');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('clears session on 401 and 403 hydration errors', () => {
    const on401 = resolveSessionHydrationError(
      new ApiClientError(401, 'UNAUTHORIZED', 'Token expired')
    );
    assert.equal(on401.shouldClearSession, true);
    assert.equal(on401.authError, null);

    const on403 = resolveSessionHydrationError(
      new ApiClientError(403, 'FORBIDDEN', 'Account disabled')
    );
    assert.equal(on403.shouldClearSession, true);
    assert.equal(on403.authError, null);
  });

  it('preserves session and exposes retryable error during network failure and timeout', () => {
    const onNetwork = resolveSessionHydrationError(
      new ApiClientError(0, 'NETWORK_ERROR', 'Unable to reach server')
    );
    assert.equal(onNetwork.shouldClearSession, false);
    assert.equal(onNetwork.authError?.code, 'NETWORK_ERROR');

    const onTimeout = resolveSessionHydrationError(
      new ApiClientError(0, 'REQUEST_TIMEOUT', 'Request timed out')
    );
    assert.equal(onTimeout.shouldClearSession, false);
    assert.equal(onTimeout.authError?.code, 'REQUEST_TIMEOUT');
  });

  it('surfaces network failures cleanly as ApiClientError', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new TypeError('fetch failed');
    };

    try {
      await assert.rejects(
        () => apiRequest('/health'),
        (err: unknown) =>
          err instanceof ApiClientError && err.code === 'NETWORK_ERROR'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});

describe('Controlled mock fallback gating', () => {
  it('disables mock fallback unless NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=true', async () => {
    const originalEnv = process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK;
    const originalFetch = globalThis.fetch;

    try {
      delete process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK;
      assert.equal(isMockFallbackEnabled(), false);
      assert.equal(
        shouldFallbackToMock(new ApiClientError(404, 'NOT_FOUND', 'Not found')),
        false
      );

      process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK = 'false';
      assert.equal(isMockFallbackEnabled(), false);

      globalThis.fetch = async () =>
        mockJsonResponse(404, {
          success: false,
          error: { code: 'NOT_FOUND', message: 'Route not found' },
        });

      await assert.rejects(
        () => listClinicians(),
        (err: unknown) => err instanceof ApiClientError && err.status === 404
      );
      await assert.rejects(
        () => listMyAppointments('valid-token'),
        (err: unknown) => err instanceof ApiClientError && err.status === 404
      );

      process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK = 'true';
      assert.equal(isMockFallbackEnabled(), true);

      const cliniciansRes = await listClinicians();
      assert.equal(cliniciansRes.source, 'mock');
      assert.ok(cliniciansRes.data.length > 0);
      assert.ok(cliniciansRes.meta);

      const apptsRes = await listMyAppointments('valid-token');
      assert.equal(apptsRes.source, 'mock');
      assert.ok(apptsRes.meta);

      // Even with mock fallback enabled, 401/403/500 must NOT be converted to mock data
      globalThis.fetch = async () =>
        mockJsonResponse(401, {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Unauthorized' },
        });
      await assert.rejects(
        () => listMyAppointments('bad-token'),
        (err: unknown) => err instanceof ApiClientError && err.status === 401
      );
    } finally {
      globalThis.fetch = originalFetch;
      if (originalEnv === undefined) {
        delete process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK;
      } else {
        process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK = originalEnv;
      }
    }
  });
});

describe('Mock filtering, pagination, and clinician slot refresh', () => {
  beforeEach(() => {
    resetMockStore();
  });

  it('filters clinicians before paginating and handles invalid/empty pages safely', () => {
    const page1 = getMockClinicians({
      specialty: 'Family Medicine',
      page: 1,
      limit: 1,
    });
    const page2 = getMockClinicians({
      specialty: 'Family Medicine',
      page: 2,
      limit: 1,
    });

    assert.equal(page1.meta.total, 2);
    assert.equal(page1.meta.totalPages, 2);
    assert.equal(page1.data.length, 1);
    assert.equal(page2.data.length, 1);
    assert.notEqual(page1.data[0].id, page2.data[0].id);

    const outOfRange = getMockClinicians({
      specialty: 'Family Medicine',
      page: 99,
      limit: 1,
    });
    assert.equal(outOfRange.data.length, 0);
    assert.equal(outOfRange.meta.total, 2);

    const invalidPage = paginateItems(['a', 'b', 'c'], -3, 2);
    assert.equal(invalidPage.meta.page, 1);
    assert.deepEqual(invalidPage.data, ['a', 'b']);

    const emptySearch = getMockClinicians({ search: 'nonexistent-specialty-xyz' });
    assert.equal(emptySearch.data.length, 0);
    assert.equal(emptySearch.meta.total, 0);
    assert.equal(emptySearch.meta.totalPages, 0);
  });

  it('filters and paginates mock appointments consistently', () => {
    const completed = getMockAppointments({ status: 'completed', page: 1, limit: 5 });
    assert.equal(completed.meta.total, 1);
    assert.equal(completed.data[0].status, 'completed');
  });

  it('refreshes clinician-specific slots when switching clinicians and handles booking/reschedule/cancel', async () => {
    const clinicians = await listClinicians({}, { useMockOnly: true });
    assert.ok(clinicians.data.length >= 2);
    const docA = clinicians.data[0];
    const docB = clinicians.data[1];

    const slotsA = await listClinicianSlots(
      docA.id,
      { status: 'available' },
      { useMockOnly: true }
    );
    const slotsB = await listClinicianSlots(
      docB.id,
      { status: 'available' },
      { useMockOnly: true }
    );
    assert.ok(slotsA.data.length >= 2);
    assert.ok(slotsB.data.length >= 1);
    assert.ok(slotsA.data.every((s) => s.clinicianId === docA.id));
    assert.ok(slotsB.data.every((s) => s.clinicianId === docB.id));

    const firstSlot = slotsA.data[0];
    const secondSlot = slotsA.data[1];

    const booked = await bookAppointment(
      null,
      {
        clinicianId: docA.id,
        slotId: firstSlot.id,
        reasonForVisit: 'Annual wellness visit',
      },
      { useMockOnly: true, userId: 'u-test' }
    );
    assert.equal(booked.data.status, 'booked');

    await assert.rejects(
      () =>
        bookAppointment(
          null,
          { clinicianId: docA.id, slotId: firstSlot.id },
          { useMockOnly: true, userId: 'u-other' }
        ),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 409 &&
        err.code === 'SLOT_ALREADY_BOOKED'
    );

    const rescheduled = await rescheduleAppointment(
      null,
      booked.data.id,
      { newSlotId: secondSlot.id, reason: 'Moved to later time' },
      { useMockOnly: true, userId: 'u-test' }
    );
    assert.equal(rescheduled.data.slotId, secondSlot.id);

    const cancelled = await cancelAppointment(
      null,
      booked.data.id,
      { reason: 'No longer needed' },
      { useMockOnly: true, userId: 'u-test' }
    );
    assert.equal(cancelled.data.status, 'cancelled');

    const slotsAfterCancel = await listClinicianSlots(
      docA.id,
      { status: 'available' },
      { useMockOnly: true }
    );
    assert.ok(slotsAfterCancel.data.some((s) => s.id === secondSlot.id));

    const specialties = await listSpecialties({ useMockOnly: true });
    assert.ok(specialties.data.includes('Cardiology'));
    const details = await getClinicianById(docB.id, { useMockOnly: true });
    assert.equal(details.data.id, docB.id);
  });
});

describe('Dashboard appointment counts & tab keyboard navigation', () => {
  it('counts all past/closed/rescheduled visits accurately beyond the 4 displayed recent items', () => {
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const pastIso = (daysAgo: number) =>
      new Date(Date.now() - daysAgo * 86_400_000).toISOString();

    const dataset: Appointment[] = [
      makeAppointment({ id: 'u1', startAt: futureIso, status: 'booked' }),
      makeAppointment({ id: 'u2', startAt: futureIso, status: 'checked_in' }),
      makeAppointment({ id: 'h1', startAt: futureIso, status: 'rescheduled' }),
      makeAppointment({ id: 'h2', startAt: pastIso(1), status: 'completed' }),
      makeAppointment({ id: 'h3', startAt: pastIso(2), status: 'cancelled' }),
      makeAppointment({ id: 'h4', startAt: pastIso(3), status: 'no_show' }),
      makeAppointment({ id: 'h5', startAt: pastIso(4), status: 'completed' }),
      makeAppointment({ id: 'h6', startAt: pastIso(5), status: 'booked' }),
    ];

    const { upcoming, history } = partitionAppointments(dataset);
    assert.equal(upcoming.length, 2);
    assert.equal(history.length, 6);
    assert.ok(history.some((a) => a.id === 'h1' && a.status === 'rescheduled'));
    assert.equal(history.slice(0, 4).length, 4);
  });

  it('supports ArrowLeft, ArrowRight, Home, and End navigation on appointment tabs', () => {
    assert.equal(getNextTabIndex(0, 'ArrowRight', 2), 1);
    assert.equal(getNextTabIndex(1, 'ArrowRight', 2), 0);
    assert.equal(getNextTabIndex(0, 'ArrowLeft', 2), 1);
    assert.equal(getNextTabIndex(1, 'ArrowLeft', 2), 0);
    assert.equal(getNextTabIndex(1, 'Home', 2), 0);
    assert.equal(getNextTabIndex(0, 'End', 2), 1);
    assert.equal(getNextTabIndex(0, 'Enter', 2), null);
  });
});

describe('Component accessibility & effect safeguards', () => {
  it('ensures Modal preserves focus trap, focus restoration, Escape close, and visible focus rings', () => {
    const modalSource = readSrc('components/ui/Modal.tsx');
    assert.ok(modalSource.includes('role="dialog"'));
    assert.ok(modalSource.includes('aria-modal="true"'));
    assert.ok(modalSource.includes('previouslyFocused?.focus()'));
    assert.ok(modalSource.includes("event.key === 'Escape'"));
    assert.ok(modalSource.includes("event.key === 'Tab'"));
    assert.ok(modalSource.includes('focus-visible:outline-3'));
    assert.equal(modalSource.includes('focus:outline-none'), false);
  });

  it('ensures booking clinician fetch effect does not depend on selectedClinicianId and resets slot on date change', () => {
    const bookSource = readSrc('app/(patient)/book/page.tsx');
    assert.ok(bookSource.includes('}, [isDemoSession]);'));
    assert.ok(bookSource.includes('slotRequestSeqRef'));
    assert.ok(bookSource.includes('onClearSelection'));

    const slotPickerSource = readSrc('components/patient/SlotPicker.tsx');
    assert.ok(slotPickerSource.includes('onClearSelection?.()'));
  });
});
