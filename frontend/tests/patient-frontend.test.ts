import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { ApiClientError, apiRequest } from '@/lib/api';
import {
  formatDateKeyLabel,
  formatTimeRange,
  isFutureIso,
  toLocalDateKey,
} from '@/lib/date';
import { resetMockStore } from '@/lib/mockData';
import {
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

function mockJsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Validation helpers', () => {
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

describe('Auth service API integration', () => {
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

describe('Doctor directory, booking, reschedule, and cancellation', () => {
  beforeEach(() => {
    resetMockStore();
  });

  it('searches clinicians, filters by specialty, and fetches clinician details', async () => {
    const allRes = await listClinicians({}, { useMockOnly: true });
    assert.ok(allRes.data.length >= 4);

    const specialties = await listSpecialties({ useMockOnly: true });
    assert.ok(specialties.data.includes('Cardiology'));

    const filtered = await listClinicians(
      { specialty: 'Cardiology', search: 'Chen' },
      { useMockOnly: true }
    );
    assert.equal(filtered.data.length, 1);
    assert.equal(filtered.data[0].fullName, 'Dr. Marcus Chen');

    const details = await getClinicianById(filtered.data[0].id, {
      useMockOnly: true,
    });
    assert.equal(details.data.department, 'Heart & Vascular Wing');
  });

  it('books an open slot, prevents double-booking (409), reschedules, and releases slot on cancel', async () => {
    const clinicians = await listClinicians({}, { useMockOnly: true });
    const doctor = clinicians.data[0];

    const initialSlots = await listClinicianSlots(
      doctor.id,
      { status: 'available' },
      { useMockOnly: true }
    );
    assert.ok(initialSlots.data.length >= 2);
    const firstSlot = initialSlots.data[0];
    const secondSlot = initialSlots.data[1];

    // 1. Book firstSlot
    const booked = await bookAppointment(
      null,
      {
        clinicianId: doctor.id,
        slotId: firstSlot.id,
        reasonForVisit: 'Annual wellness visit',
      },
      { useMockOnly: true, userId: 'u-test' }
    );
    assert.equal(booked.data.status, 'booked');
    assert.equal(booked.data.slotId, firstSlot.id);

    // 2. Double-booking firstSlot must throw 409 SLOT_ALREADY_BOOKED
    await assert.rejects(
      () =>
        bookAppointment(
          null,
          { clinicianId: doctor.id, slotId: firstSlot.id },
          { useMockOnly: true, userId: 'u-other' }
        ),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 409 &&
        err.code === 'SLOT_ALREADY_BOOKED'
    );

    // 3. Reschedule from firstSlot -> secondSlot
    const rescheduled = await rescheduleAppointment(
      null,
      booked.data.id,
      { newSlotId: secondSlot.id, reason: 'Moved to later time' },
      { useMockOnly: true, userId: 'u-test' }
    );
    assert.equal(rescheduled.data.slotId, secondSlot.id);
    assert.equal(rescheduled.data.status, 'booked');

    // Old slot (firstSlot) should now be available again
    const slotsAfterReschedule = await listClinicianSlots(
      doctor.id,
      { status: 'available' },
      { useMockOnly: true }
    );
    assert.ok(slotsAfterReschedule.data.some((s) => s.id === firstSlot.id));
    assert.ok(!slotsAfterReschedule.data.some((s) => s.id === secondSlot.id));

    // 4. Cancel appointment -> releases secondSlot back to available
    const cancelled = await cancelAppointment(
      null,
      booked.data.id,
      { reason: 'No longer needed' },
      { useMockOnly: true, userId: 'u-test' }
    );
    assert.equal(cancelled.data.status, 'cancelled');

    const slotsAfterCancel = await listClinicianSlots(
      doctor.id,
      { status: 'available' },
      { useMockOnly: true }
    );
    assert.ok(slotsAfterCancel.data.some((s) => s.id === secondSlot.id));

    // Verify appointment appears in listMyAppointments with cancelled status
    const myAppointments = await listMyAppointments(null, {}, { useMockOnly: true });
    const found = myAppointments.data.find((a) => a.id === booked.data.id);
    assert.equal(found?.status, 'cancelled');
  });

  it('does not swallow 403 or 500 backend errors into mock data', async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async () =>
      mockJsonResponse(403, {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Clinicians cannot book appointments.',
        },
      });

    try {
      await assert.rejects(
        () =>
          bookAppointment('valid-token', {
            clinicianId: 'c1',
            slotId: 's1',
          }),
        (err: unknown) =>
          err instanceof ApiClientError &&
          err.status === 403 &&
          err.code === 'FORBIDDEN'
      );

      globalThis.fetch = async () =>
        mockJsonResponse(500, {
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Unexpected database error.',
          },
        });

      await assert.rejects(
        () => listClinicians(),
        (err: unknown) =>
          err instanceof ApiClientError &&
          err.status === 500 &&
          err.code === 'INTERNAL_ERROR'
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
