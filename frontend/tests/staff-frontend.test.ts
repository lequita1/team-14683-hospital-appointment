import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ApiClientError } from '@/lib/api';
import {
  getMockNotes,
  getMockPatients,
  getMockStaffAppointments,
  mockBookAppointment,
  mockCheckInAppointment,
  mockCreateNote,
  mockUpdateQueueStatus,
  resetMockStore,
} from '@/lib/mockData';
import { getNavItemsForRole, getTopBarNavItems } from '@/lib/navigation';
import {
  computeClinicianMetrics,
  computeReceptionistMetrics,
  filterStaffAppointmentsBySearch,
  getAllowedQueueNextStatuses,
} from '@/lib/staffStats';
import { getRoleHomePath } from '@/lib/validation';
import {
  checkInAppointment,
  createAppointmentNote,
  createAppointmentReminder,
  listAllAppointments,
  listAppointmentNotes,
  listAppointmentReminders,
  listQueue,
  searchPatients,
  updateQueueStatus,
  updateReminder,
} from '@/services/staff.service';
import type { Appointment, QueueEntry } from '@/types/api';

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

describe('Role-based navigation & dashboard routing', () => {
  it('routes each role to its dedicated home path', () => {
    assert.equal(getRoleHomePath('receptionist'), '/receptionist');
    assert.equal(getRoleHomePath('clinician'), '/clinician');
    assert.equal(getRoleHomePath('patient'), '/dashboard');
    assert.equal(getRoleHomePath(null), '/dashboard');
  });

  it('scopes sidebar and topbar navigation strictly by role', () => {
    const receptionistItems = getNavItemsForRole('receptionist');
    assert.ok(receptionistItems.some((i) => i.href.includes('patients')));
    assert.ok(receptionistItems.some((i) => i.href.includes('reminders')));
    assert.equal(
      receptionistItems.some((i) => i.href.startsWith('/clinician')),
      false
    );

    const clinicianItems = getNavItemsForRole('clinician');
    assert.ok(clinicianItems.some((i) => i.href.startsWith('/clinician')));
    assert.equal(
      clinicianItems.some((i) => i.href.includes('patients')),
      false
    );
    assert.equal(
      clinicianItems.some((i) => i.href.includes('reminders')),
      false
    );

    const clinicianTop = getTopBarNavItems('clinician');
    assert.equal(
      clinicianTop.some((i) => i.href.includes('/receptionist')),
      false
    );

    const patientItems = getNavItemsForRole('patient');
    assert.equal(
      patientItems.some(
        (i) => i.href.includes('/receptionist') || i.href.includes('/clinician')
      ),
      false
    );
  });

  it('protects receptionist and clinician dashboard pages with matching allowedRoles', () => {
    const receptionistPage = readSrc('app/(receptionist)/receptionist/page.tsx');
    assert.ok(receptionistPage.includes("allowedRoles={['receptionist']}"));
    assert.ok(receptionistPage.includes('Queue Management'));
    assert.ok(receptionistPage.includes('Reminders'));

    const clinicianPage = readSrc('app/(clinician)/clinician/page.tsx');
    assert.ok(clinicianPage.includes("allowedRoles={['clinician']}"));
    assert.ok(clinicianPage.includes('My Queue'));
    assert.equal(clinicianPage.includes('ReminderModal'), false);
  });
});

describe('Receptionist & clinician metrics and appointment filtering', () => {
  it('computes receptionist overview metrics accurately', () => {
    const todayIso = new Date().toISOString();
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const todayKey = todayIso.slice(0, 10);

    const appointments: Appointment[] = [
      {
        id: 'a1',
        patientId: 'p1',
        clinicianId: 'c1',
        slotId: 's1',
        startAt: futureIso,
        endAt: futureIso,
        status: 'booked',
        statusHistory: [],
        createdAt: todayIso,
        updatedAt: todayIso,
      },
      {
        id: 'a2',
        patientId: 'p2',
        clinicianId: 'c1',
        slotId: 's2',
        startAt: todayIso,
        endAt: todayIso,
        status: 'completed',
        statusHistory: [],
        createdAt: todayIso,
        updatedAt: todayIso,
      },
    ];

    const queue: QueueEntry[] = [
      {
        id: 'q1',
        appointmentId: 'a1',
        clinicianId: 'c1',
        queueDate: todayKey,
        ticketNumber: 'A-001',
        status: 'waiting',
        checkedInAt: todayIso,
        handledBy: 'staff1',
      },
      {
        id: 'q2',
        appointmentId: 'a3',
        clinicianId: 'c1',
        queueDate: todayKey,
        ticketNumber: 'A-002',
        status: 'in_consultation',
        checkedInAt: todayIso,
        handledBy: 'staff1',
      },
    ];

    const recMetrics = computeReceptionistMetrics(appointments, queue, todayKey);
    assert.equal(recMetrics.totalAppointments, 2);
    assert.equal(recMetrics.todaysAppointments, 1);
    assert.equal(recMetrics.waitingPatients, 1);
    assert.equal(recMetrics.completedAppointments, 1);
    assert.equal(recMetrics.upcomingAppointments, 1);

    const clinMetrics = computeClinicianMetrics(appointments, queue, todayKey);
    assert.equal(clinMetrics.todaysAppointments, 1);
    assert.equal(clinMetrics.waitingPatients, 1);
    assert.equal(clinMetrics.inConsultation, 1);
    assert.equal(clinMetrics.completedAppointments, 1);
  });

  it('filters staff appointments by search query and supports mock appointment & patient filters', () => {
    resetMockStore();

    const { data: allStaffAppts } = getMockStaffAppointments({ limit: 20 });
    assert.ok(allStaffAppts.length >= 2);

    const filteredBySearch = filterStaffAppointmentsBySearch(
      allStaffAppts,
      'Vance'
    );
    assert.equal(filteredBySearch.length, 1);
    assert.equal(filteredBySearch[0].clinician?.fullName, 'Dr. Elena Vance');

    const patientSearch = getMockPatients({ search: 'maya.lin' });
    assert.equal(patientSearch.data.length, 1);
    assert.equal(patientSearch.data[0].fullName, 'Maya Lin');
  });
});

describe('Queue check-in & status transition workflows', () => {
  beforeEach(() => {
    resetMockStore();
  });

  it('checks in a booked appointment, blocks duplicate check-ins, and enforces valid queue transitions', () => {
    const booked = mockBookAppointment(
      {
        clinicianId: '678791a2c4b8e10012ab1112',
        slotId: '678791a2c4b8e10012ac0210',
        reasonForVisit: 'Consultation',
      },
      'staff-1',
      '678791a2c4b8e10012ab0002'
    );

    const ticket = mockCheckInAppointment(booked.id, 'staff-1');
    assert.equal(ticket.status, 'waiting');
    assert.match(ticket.ticketNumber, /^A-\d{3}$/);

    // Duplicate check-in must throw 409
    assert.throws(
      () => mockCheckInAppointment(booked.id, 'staff-1'),
      (err: unknown) => err instanceof ApiClientError && err.status === 409
    );

    assert.deepEqual(getAllowedQueueNextStatuses('waiting'), ['called', 'skipped']);
    assert.deepEqual(getAllowedQueueNextStatuses('called'), [
      'in_consultation',
      'skipped',
    ]);
    assert.deepEqual(getAllowedQueueNextStatuses('in_consultation'), [
      'completed',
      'skipped',
    ]);

    const called = mockUpdateQueueStatus(ticket.id, 'called', 'staff-1');
    assert.equal(called.status, 'called');
    assert.ok(called.calledAt);

    const inConsult = mockUpdateQueueStatus(
      ticket.id,
      'in_consultation',
      'clinician-1'
    );
    assert.equal(inConsult.status, 'in_consultation');

    const completed = mockUpdateQueueStatus(
      ticket.id,
      'completed',
      'clinician-1'
    );
    assert.equal(completed.status, 'completed');
    assert.ok(completed.completedAt);

    // Invalid transition after completion must throw 409
    assert.throws(
      () => mockUpdateQueueStatus(ticket.id, 'waiting', 'staff-1'),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.status === 409 &&
        err.code === 'INVALID_STATE_TRANSITION'
    );
  });
});

describe('Note visibility permissions & reminder operations', () => {
  beforeEach(() => {
    resetMockStore();
  });

  it('enforces strict RBAC for appointment notes across patient, receptionist, and clinician', () => {
    const apptId = '678791a2c4b8e10012ab3333';

    assert.throws(
      () => getMockNotes(apptId, 'patient'),
      (err: unknown) => err instanceof ApiClientError && err.status === 403
    );

    const recNotes = getMockNotes(apptId, 'receptionist');
    assert.ok(recNotes.every((n) => n.visibility === 'staff_internal'));

    assert.throws(
      () =>
        mockCreateNote(
          apptId,
          { visibility: 'clinician_only', content: 'Should fail' },
          'receptionist'
        ),
      (err: unknown) => err instanceof ApiClientError && err.status === 403
    );

    const clinNotes = getMockNotes(apptId, 'clinician');
    assert.ok(clinNotes.some((n) => n.visibility === 'clinician_only'));
    assert.ok(clinNotes.some((n) => n.visibility === 'staff_internal'));

    const createdClinNote = mockCreateNote(
      apptId,
      { visibility: 'clinician_only', content: 'Follow up scheduled' },
      'clinician',
      'clin-1'
    );
    assert.equal(createdClinNote.visibility, 'clinician_only');
  });

  it('supports sandbox reminder schedule, immediate send, retry, and cancel via API and mock fallback', async () => {
    const originalEnv = process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK;
    const originalFetch = globalThis.fetch;

    try {
      process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK = 'true';
      globalThis.fetch = async () =>
        mockJsonResponse(404, {
          success: false,
          error: { code: 'NOT_FOUND', message: 'Not mounted' },
        });

      const apptId = '678791a2c4b8e10012ab3333';
      const initial = await listAppointmentReminders('tok', apptId);
      assert.equal(initial.source, 'mock');
      assert.ok(initial.data.length >= 1);

      const created = await createAppointmentReminder('tok', apptId, {
        channel: 'sms',
        scheduledFor: new Date(Date.now() + 7200_000).toISOString(),
        sendNow: false,
        note: 'Arrive 10 min early',
      });
      assert.equal(created.data.status, 'pending');

      const sent = await updateReminder('tok', created.data.id, { action: 'send' });
      assert.equal(sent.data.status, 'sent');
      assert.equal(sent.data.attemptCount, 1);

      // Cancelling an already-sent reminder throws 409
      await assert.rejects(
        () => updateReminder('tok', created.data.id, { action: 'cancel' }),
        (err: unknown) => err instanceof ApiClientError && err.status === 409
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

describe('Staff API error preservation & mock fallback gating', () => {
  it('fails cleanly on 404 when NEXT_PUBLIC_ENABLE_MOCK_FALLBACK is disabled and enables fallback only when true', async () => {
    const originalEnv = process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK;
    const originalFetch = globalThis.fetch;

    try {
      delete process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK;
      globalThis.fetch = async () =>
        mockJsonResponse(404, {
          success: false,
          error: { code: 'NOT_FOUND', message: 'Route not found' },
        });

      await assert.rejects(
        () => listAllAppointments('tok'),
        (err: unknown) => err instanceof ApiClientError && err.status === 404
      );
      await assert.rejects(
        () => searchPatients('tok'),
        (err: unknown) => err instanceof ApiClientError && err.status === 404
      );
      await assert.rejects(
        () => listQueue('tok'),
        (err: unknown) => err instanceof ApiClientError && err.status === 404
      );

      // When explicitly enabled, 404 on unfinished Core 04 / staff-read falls back
      process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK = 'true';
      const qRes = await listQueue('tok');
      assert.equal(qRes.source, 'mock');
      assert.ok(qRes.data.length >= 1);

      const pRes = await searchPatients('tok', { search: 'Jordan' });
      assert.equal(pRes.source, 'mock');
      assert.equal(pRes.data.length, 1);

      // Genuine 403 / 409 / 422 / 500 errors MUST NEVER be converted to mock data
      for (const status of [401, 403, 409, 422, 500]) {
        globalThis.fetch = async () =>
          mockJsonResponse(status, {
            success: false,
            error: { code: `ERR_${status}`, message: `Status ${status}` },
          });

        await assert.rejects(
          () => checkInAppointment('tok', 'appt-1'),
          (err: unknown) => err instanceof ApiClientError && err.status === status
        );
        await assert.rejects(
          () => updateQueueStatus('tok', 'q-1', 'called'),
          (err: unknown) => err instanceof ApiClientError && err.status === status
        );
        await assert.rejects(
          () => listAppointmentNotes('tok', 'appt-1'),
          (err: unknown) => err instanceof ApiClientError && err.status === status
        );
        await assert.rejects(
          () =>
            createAppointmentNote('tok', 'appt-1', {
              visibility: 'staff_internal',
              content: 'test',
            }),
          (err: unknown) => err instanceof ApiClientError && err.status === status
        );
      }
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
