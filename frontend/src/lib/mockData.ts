import { ApiClientError } from '@/lib/api';
import type {
  ApiMeta,
  Appointment,
  AppointmentNote,
  AppointmentQueryParams,
  BookAppointmentRequest,
  CancelAppointmentRequest,
  Clinician,
  ClinicianQueryParams,
  CreateNoteRequest,
  CreateReminderRequest,
  PatientQueryParams,
  PatientSummary,
  QueueEntry,
  QueueQueryParams,
  QueueStatus,
  ReminderRecord,
  RescheduleAppointmentRequest,
  Slot,
  UpdateReminderRequest,
  UserRole,
} from '@/types/api';

/**
 * Fictional test data aligned with /docs/api-contract.md (v1).
 * Used ONLY when the user selects Demo Patient mode or when Core 01–03
 * backend endpoints are unavailable (offline / 404 not yet mounted).
 */

export const MOCK_CLINICIANS: Clinician[] = [
  {
    id: '678791a2c4b8e10012ab1111',
    fullName: 'Dr. Elena Vance',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
    bio: 'Coordinates primary preventive visits, annual wellness scheduling, and routine follow-up appointments.',
    isActive: true,
  },
  {
    id: '678791a2c4b8e10012ab1112',
    fullName: 'Dr. Marcus Chen',
    specialty: 'Cardiology',
    department: 'Heart & Vascular Wing',
    bio: 'Handles outpatient cardiac consultation scheduling and routine blood pressure follow-up visits.',
    isActive: true,
  },
  {
    id: '678791a2c4b8e10012ab1113',
    fullName: 'Dr. Priya Nair',
    specialty: 'Pediatrics',
    department: 'Children & Youth Center',
    bio: 'Manages pediatric wellness check appointments, immunization visits, and school physical scheduling.',
    isActive: true,
  },
  {
    id: '678791a2c4b8e10012ab1114',
    fullName: 'Dr. Samuel Okafor',
    specialty: 'Dermatology',
    department: 'Outpatient Clinic B',
    bio: 'Coordinates outpatient skin evaluation appointments and scheduled follow-up consultations.',
    isActive: true,
  },
  {
    id: '678791a2c4b8e10012ab1115',
    fullName: 'Dr. Hannah Brooks',
    specialty: 'Orthopedics',
    department: 'Mobility & Joint Clinic',
    bio: 'Supports appointment scheduling for musculoskeletal consultations and post-visit mobility check-ins.',
    isActive: true,
  },
  {
    id: '678791a2c4b8e10012ab1116',
    fullName: 'Dr. Lucas Morales',
    specialty: 'Family Medicine',
    department: 'Community Care Suite',
    bio: 'Focuses on general outpatient scheduling, continuity follow-ups, and care coordination visits.',
    isActive: true,
  },
];

function buildDaySlotIso(daysFromToday: number, hourUtc: number, minuteUtc: number): string {
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  base.setUTCDate(base.getUTCDate() + daysFromToday);
  base.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return base.toISOString();
}

function createInitialMockSlots(): Slot[] {
  const slots: Slot[] = [];
  const timeWindows = [
    [9, 0],
    [9, 30],
    [10, 30],
    [13, 0],
    [14, 30],
  ];

  MOCK_CLINICIANS.forEach((clinician, cIndex) => {
    for (let dayOffset = 1; dayOffset <= 4; dayOffset += 1) {
      timeWindows.forEach(([hour, minute], tIndex) => {
        const startAt = buildDaySlotIso(dayOffset, hour, minute);
        const endDate = new Date(startAt);
        endDate.setUTCMinutes(endDate.getUTCMinutes() + 30);

        const isPreBooked = cIndex === 0 && dayOffset === 1 && tIndex === 0;
        const slotId = `678791a2c4b8e10012ac${String(cIndex + 1).padStart(2, '0')}${dayOffset}${tIndex}`;

        slots.push({
          id: slotId,
          clinicianId: clinician.id,
          scheduleId: `678791a2c4b8e10012ad000${cIndex + 1}`,
          startAt,
          endAt: endDate.toISOString(),
          status: isPreBooked ? 'booked' : 'available',
          activeAppointmentId: isPreBooked ? '678791a2c4b8e10012ab3333' : null,
          version: 1,
        });
      });
    }
  });

  // Add a past slot for completed appointment history
  slots.push({
    id: '678791a2c4b8e10012ac9901',
    clinicianId: MOCK_CLINICIANS[1].id,
    scheduleId: '678791a2c4b8e10012ad0002',
    startAt: buildDaySlotIso(-7, 10, 0),
    endAt: buildDaySlotIso(-7, 10, 30),
    status: 'booked',
    activeAppointmentId: '678791a2c4b8e10012ab3334',
    version: 1,
  });

  return slots;
}

function createInitialMockAppointments(slots: Slot[]): Appointment[] {
  const upcomingSlot = slots.find((s) => s.id === '678791a2c4b8e10012ac0110') ?? slots[0];
  const pastSlot = slots.find((s) => s.id === '678791a2c4b8e10012ac9901') ?? slots[1];
  const nowIso = new Date().toISOString();

  return [
    {
      id: '678791a2c4b8e10012ab3333',
      patientId: '678791a2c4b8e10012ab0001',
      clinicianId: upcomingSlot.clinicianId,
      slotId: upcomingSlot.id,
      startAt: upcomingSlot.startAt,
      endAt: upcomingSlot.endAt,
      status: 'booked',
      reasonForVisit: 'Routine annual check-in',
      statusHistory: [
        {
          status: 'booked',
          changedBy: '678791a2c4b8e10012ab0099',
          changedAt: nowIso,
        },
      ],
      reminder: {
        channel: 'in_app',
        scheduledFor: upcomingSlot.startAt,
        status: 'pending',
      },
      clinician: {
        id: MOCK_CLINICIANS[0].id,
        fullName: MOCK_CLINICIANS[0].fullName,
        specialty: MOCK_CLINICIANS[0].specialty,
        department: MOCK_CLINICIANS[0].department,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: '678791a2c4b8e10012ab3334',
      patientId: '678791a2c4b8e10012ab0001',
      clinicianId: pastSlot.clinicianId,
      slotId: pastSlot.id,
      startAt: pastSlot.startAt,
      endAt: pastSlot.endAt,
      status: 'completed',
      reasonForVisit: 'Routine blood pressure follow-up',
      statusHistory: [
        {
          status: 'booked',
          changedBy: '678791a2c4b8e10012ab0099',
          changedAt: pastSlot.startAt,
        },
        {
          status: 'completed',
          changedBy: '678791a2c4b8e10012ab1112',
          changedAt: pastSlot.endAt,
        },
      ],
      clinician: {
        id: MOCK_CLINICIANS[1].id,
        fullName: MOCK_CLINICIANS[1].fullName,
        specialty: MOCK_CLINICIANS[1].specialty,
        department: MOCK_CLINICIANS[1].department,
      },
      createdAt: pastSlot.startAt,
      updatedAt: pastSlot.endAt,
    },
  ];
}

export const MOCK_PATIENTS: PatientSummary[] = [
  {
    id: '678791a2c4b8e10012ab0001',
    fullName: 'Jordan Rivera',
    email: 'jordan.rivera@example.test',
    phone: '+1-555-0142',
  },
  {
    id: '678791a2c4b8e10012ab0002',
    fullName: 'Maya Lin',
    email: 'maya.lin@example.test',
    phone: '+1-555-0188',
  },
  {
    id: '678791a2c4b8e10012ab0003',
    fullName: 'Owen Carter',
    email: 'owen.carter@example.test',
    phone: '+1-555-0164',
  },
  {
    id: '678791a2c4b8e10012ab0004',
    fullName: 'Sofia Patel',
    email: 'sofia.patel@example.test',
    phone: '+1-555-0191',
  },
];

let mockSlots: Slot[] = createInitialMockSlots();
let mockAppointments: Appointment[] = createInitialMockAppointments(mockSlots);

function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialMockQueue(): QueueEntry[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: '678791a2c4b8e10012ae0001',
      appointmentId: '678791a2c4b8e10012ab3333',
      clinicianId: MOCK_CLINICIANS[0].id,
      queueDate: todayDateKey(),
      ticketNumber: 'A-001',
      status: 'waiting',
      checkedInAt: nowIso,
      calledAt: null,
      completedAt: null,
      handledBy: '678791a2c4b8e10012ab0050',
      patient: { id: MOCK_PATIENTS[0].id, fullName: MOCK_PATIENTS[0].fullName },
      clinician: {
        id: MOCK_CLINICIANS[0].id,
        fullName: MOCK_CLINICIANS[0].fullName,
        specialty: MOCK_CLINICIANS[0].specialty,
        department: MOCK_CLINICIANS[0].department,
      },
    },
  ];
}

function createInitialMockReminders(): ReminderRecord[] {
  const nowIso = new Date().toISOString();
  const tomorrowIso = new Date(Date.now() + 86_400_000).toISOString();
  return [
    {
      id: '678791a2c4b8e10012af0001',
      appointmentId: '678791a2c4b8e10012ab3333',
      channel: 'in_app',
      scheduledFor: tomorrowIso,
      status: 'pending',
      sentAt: null,
      attemptCount: 0,
      mode: 'sandbox',
      note: '24h pre-visit arrival reminder',
      createdBy: '678791a2c4b8e10012ab0050',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: '678791a2c4b8e10012af0002',
      appointmentId: '678791a2c4b8e10012ab3334',
      channel: 'email',
      scheduledFor: nowIso,
      status: 'sent',
      sentAt: nowIso,
      attemptCount: 1,
      mode: 'sandbox',
      note: 'Confirmation sent via sandbox',
      createdBy: '678791a2c4b8e10012ab0050',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createInitialMockNotes(): Record<string, AppointmentNote[]> {
  const nowIso = new Date().toISOString();
  return {
    '678791a2c4b8e10012ab3333': [
      {
        id: '678791a2c4b8e10012ab5555',
        authorId: '678791a2c4b8e10012ab0050',
        authorRole: 'receptionist',
        visibility: 'staff_internal',
        content: 'Patient requested confirmation of arrival window at reception.',
        createdAt: nowIso,
      },
      {
        id: '678791a2c4b8e10012ab5556',
        authorId: '678791a2c4b8e10012ab1111',
        authorRole: 'clinician',
        visibility: 'clinician_only',
        content: 'Follow-up scheduling preference noted for next month.',
        createdAt: nowIso,
      },
    ],
  };
}

let mockQueue: QueueEntry[] = createInitialMockQueue();
let mockReminders: ReminderRecord[] = createInitialMockReminders();
let mockNotesByAppointment: Record<string, AppointmentNote[]> = createInitialMockNotes();

export function resetMockStore(): void {
  mockSlots = createInitialMockSlots();
  mockAppointments = createInitialMockAppointments(mockSlots);
  mockQueue = createInitialMockQueue();
  mockReminders = createInitialMockReminders();
  mockNotesByAppointment = createInitialMockNotes();
}

export function getMockSpecialties(): string[] {
  return Array.from(new Set(MOCK_CLINICIANS.map((c) => c.specialty))).sort();
}

export function paginateItems<T>(
  items: T[],
  rawPage?: number,
  rawLimit?: number
): { data: T[]; meta: ApiMeta } {
  const limit =
    typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(100, Math.floor(rawLimit))
      : 20;
  const page =
    typeof rawPage === 'number' && Number.isFinite(rawPage) && rawPage >= 1
      ? Math.floor(rawPage)
      : 1;
  const total = items.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  const start = (page - 1) * limit;

  return {
    data: items.slice(start, start + limit),
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
}

export function getMockClinicians(
  params?: ClinicianQueryParams
): { data: Clinician[]; meta: ApiMeta } {
  const search = params?.search?.trim().toLowerCase() ?? '';
  const specialty = params?.specialty?.trim().toLowerCase() ?? '';
  const department = params?.department?.trim().toLowerCase() ?? '';

  const filtered = MOCK_CLINICIANS.filter((clinician) => {
    if (!clinician.isActive) return false;
    if (specialty && clinician.specialty.toLowerCase() !== specialty) return false;
    if (department && clinician.department.toLowerCase() !== department) return false;
    if (search) {
      const haystack = `${clinician.fullName} ${clinician.specialty} ${clinician.department}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  return paginateItems(filtered, params?.page, params?.limit);
}

export function getMockClinicianById(id: string): Clinician | undefined {
  return MOCK_CLINICIANS.find((c) => c.id === id);
}

export function getMockSlotsForClinician(
  clinicianId: string,
  params?: { from?: string; to?: string; status?: Slot['status'] }
): Slot[] {
  const desiredStatus = params?.status ?? 'available';
  const fromMs = params?.from ? new Date(params.from).getTime() : null;
  const toMs = params?.to ? new Date(params.to).getTime() : null;

  return mockSlots
    .filter((slot) => {
      if (slot.clinicianId !== clinicianId) return false;
      if (desiredStatus && slot.status !== desiredStatus) return false;
      const startMs = new Date(slot.startAt).getTime();
      if (fromMs !== null && !Number.isNaN(fromMs) && startMs < fromMs) return false;
      if (toMs !== null && !Number.isNaN(toMs) && startMs > toMs) return false;
      return true;
    })
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
}

export function getMockAppointments(
  paramsOrPatientId?: string | (AppointmentQueryParams & { patientId?: string })
): { data: Appointment[]; meta: ApiMeta } {
  const params: AppointmentQueryParams & { patientId?: string } =
    typeof paramsOrPatientId === 'string'
      ? { patientId: paramsOrPatientId }
      : paramsOrPatientId ?? {};

  const fromMs = params.from ? new Date(params.from).getTime() : null;
  const toMs = params.to ? new Date(params.to).getTime() : null;

  const filtered = mockAppointments
    .filter((appt) => {
      if (params.patientId && appt.patientId !== params.patientId) return false;
      if (params.status && appt.status !== params.status) return false;
      const startMs = new Date(appt.startAt).getTime();
      if (fromMs !== null && !Number.isNaN(fromMs) && startMs < fromMs) return false;
      if (toMs !== null && !Number.isNaN(toMs) && startMs > toMs) return false;
      return true;
    })
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());

  return paginateItems(filtered, params.page, params.limit);
}

export function mockBookAppointment(
  payload: BookAppointmentRequest,
  userId: string,
  patientId = '678791a2c4b8e10012ab0001'
): Appointment {
  const slot = mockSlots.find(
    (s) => s.id === payload.slotId && s.clinicianId === payload.clinicianId
  );

  if (!slot) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Selected time slot was not found.');
  }

  if (slot.status !== 'available') {
    throw new ApiClientError(
      409,
      'SLOT_ALREADY_BOOKED',
      'The selected time slot is no longer available. Please choose another slot.'
    );
  }

  const clinician = getMockClinicianById(payload.clinicianId);
  const nowIso = new Date().toISOString();
  const appointmentId = `678791a2c4b8e10012ab${Math.floor(1000 + Math.random() * 8999)}`;

  slot.status = 'booked';
  slot.activeAppointmentId = appointmentId;
  slot.version = (slot.version ?? 0) + 1;

  const created: Appointment = {
    id: appointmentId,
    patientId,
    clinicianId: payload.clinicianId,
    slotId: slot.id,
    startAt: slot.startAt,
    endAt: slot.endAt,
    status: 'booked',
    reasonForVisit: payload.reasonForVisit?.trim() || undefined,
    statusHistory: [
      {
        status: 'booked',
        changedBy: userId,
        changedAt: nowIso,
      },
    ],
    reminder: {
      channel: 'in_app',
      scheduledFor: slot.startAt,
      status: 'pending',
    },
    clinician: clinician
      ? {
          id: clinician.id,
          fullName: clinician.fullName,
          specialty: clinician.specialty,
          department: clinician.department,
        }
      : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  mockAppointments = [created, ...mockAppointments];
  return created;
}

export function mockRescheduleAppointment(
  appointmentId: string,
  payload: RescheduleAppointmentRequest,
  userId: string
): Appointment {
  const existing = mockAppointments.find((a) => a.id === appointmentId);
  if (!existing) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  if (existing.status !== 'booked') {
    throw new ApiClientError(
      409,
      'INVALID_STATE_TRANSITION',
      'Only booked appointments can be rescheduled.'
    );
  }

  const newSlot = mockSlots.find((s) => s.id === payload.newSlotId);
  if (!newSlot) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Selected new slot was not found.');
  }

  if (newSlot.status !== 'available') {
    throw new ApiClientError(
      409,
      'SLOT_ALREADY_BOOKED',
      'The selected time slot is no longer available. Please choose another slot.'
    );
  }

  // Release old slot atomically
  const oldSlot = mockSlots.find((s) => s.id === existing.slotId);
  if (oldSlot) {
    oldSlot.status = 'available';
    oldSlot.activeAppointmentId = null;
    oldSlot.version = (oldSlot.version ?? 0) + 1;
  }

  // Claim new slot
  newSlot.status = 'booked';
  newSlot.activeAppointmentId = existing.id;
  newSlot.version = (newSlot.version ?? 0) + 1;

  const nowIso = new Date().toISOString();
  const updated: Appointment = {
    ...existing,
    slotId: newSlot.id,
    startAt: newSlot.startAt,
    endAt: newSlot.endAt,
    status: 'booked',
    statusHistory: [
      ...existing.statusHistory,
      {
        status: 'rescheduled',
        changedBy: userId,
        reason: payload.reason?.trim() || undefined,
        changedAt: nowIso,
      },
      {
        status: 'booked',
        changedBy: userId,
        changedAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };

  mockAppointments = mockAppointments.map((a) => (a.id === appointmentId ? updated : a));
  return updated;
}

export function mockCancelAppointment(
  appointmentId: string,
  payload: CancelAppointmentRequest,
  userId: string
): Appointment {
  const existing = mockAppointments.find((a) => a.id === appointmentId);
  if (!existing) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  if (existing.status === 'cancelled' || existing.status === 'completed') {
    throw new ApiClientError(
      409,
      'INVALID_STATE_TRANSITION',
      'This appointment can no longer be cancelled.'
    );
  }

  // Release slot back to available
  const slot = mockSlots.find((s) => s.id === existing.slotId);
  if (slot && slot.activeAppointmentId === existing.id) {
    slot.status = 'available';
    slot.activeAppointmentId = null;
    slot.version = (slot.version ?? 0) + 1;
  }

  const nowIso = new Date().toISOString();
  const updated: Appointment = {
    ...existing,
    status: 'cancelled',
    statusHistory: [
      ...existing.statusHistory,
      {
        status: 'cancelled',
        changedBy: userId,
        reason: payload.reason?.trim() || undefined,
        changedAt: nowIso,
      },
    ],
    updatedAt: nowIso,
  };

  mockAppointments = mockAppointments.map((a) => (a.id === appointmentId ? updated : a));
  return updated;
}

export function getMockStaffAppointments(
  params?: AppointmentQueryParams
): { data: Appointment[]; meta: ApiMeta } {
  const fromMs = params?.from ? new Date(params.from).getTime() : null;
  const toMs = params?.to ? new Date(params.to).getTime() : null;

  const enriched = mockAppointments.map((appt) => {
    const patient = MOCK_PATIENTS.find((p) => p.id === appt.patientId) ?? null;
    const clinician = MOCK_CLINICIANS.find((c) => c.id === appt.clinicianId) ?? null;
    return {
      ...appt,
      patient: patient
        ? { id: patient.id, fullName: patient.fullName, email: patient.email }
        : appt.patient ?? null,
      clinician: clinician
        ? {
            id: clinician.id,
            fullName: clinician.fullName,
            specialty: clinician.specialty,
            department: clinician.department,
          }
        : appt.clinician ?? null,
    };
  });

  const filtered = enriched
    .filter((appt) => {
      if (params?.status && appt.status !== params.status) return false;
      if (params?.clinicianId && appt.clinicianId !== params.clinicianId) return false;
      if (params?.patientId && appt.patientId !== params.patientId) return false;
      const startMs = new Date(appt.startAt).getTime();
      if (fromMs !== null && !Number.isNaN(fromMs) && startMs < fromMs) return false;
      if (toMs !== null && !Number.isNaN(toMs) && startMs > toMs) return false;
      return true;
    })
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());

  return paginateItems(filtered, params?.page, params?.limit);
}

export function getMockPatients(
  params?: PatientQueryParams
): { data: PatientSummary[]; meta: ApiMeta } {
  const search = params?.search?.trim().toLowerCase() ?? '';
  const filtered = MOCK_PATIENTS.filter((p) => {
    if (!search) return true;
    return (
      p.fullName.toLowerCase().includes(search) ||
      p.email.toLowerCase().includes(search) ||
      (p.phone ?? '').toLowerCase().includes(search)
    );
  });
  return paginateItems(filtered, params?.page, params?.limit);
}

export function getMockQueue(
  params?: QueueQueryParams,
  clinicianIdScope?: string
): { data: QueueEntry[]; meta: ApiMeta } {
  const effectiveClinicianId = clinicianIdScope ?? params?.clinicianId;
  const filtered = mockQueue
    .filter((entry) => {
      if (params?.date && entry.queueDate !== params.date) return false;
      if (effectiveClinicianId && entry.clinicianId !== effectiveClinicianId) {
        return false;
      }
      if (params?.status && entry.status !== params.status) return false;
      return true;
    })
    .sort(
      (a, b) =>
        new Date(a.checkedInAt).getTime() - new Date(b.checkedInAt).getTime()
    );
  return paginateItems(filtered, params?.page, params?.limit);
}

export function mockCheckInAppointment(
  appointmentId: string,
  staffUserId = '678791a2c4b8e10012ab0050'
): QueueEntry {
  const appointment = mockAppointments.find((a) => a.id === appointmentId);
  if (!appointment) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  if (mockQueue.some((q) => q.appointmentId === appointmentId)) {
    throw new ApiClientError(
      409,
      'DUPLICATE_ENTRY',
      'This appointment has already been checked into the queue.'
    );
  }

  if (appointment.status !== 'booked') {
    throw new ApiClientError(
      409,
      'INVALID_STATE_TRANSITION',
      'Only booked appointments can be checked in.'
    );
  }

  const nowIso = new Date().toISOString();
  const ticketNum = `A-${String(mockQueue.length + 1).padStart(3, '0')}`;
  const patient = MOCK_PATIENTS.find((p) => p.id === appointment.patientId);
  const clinician = MOCK_CLINICIANS.find((c) => c.id === appointment.clinicianId);

  const entry: QueueEntry = {
    id: `678791a2c4b8e10012ae${String(mockQueue.length + 1).padStart(4, '0')}`,
    appointmentId,
    clinicianId: appointment.clinicianId,
    queueDate: todayDateKey(),
    ticketNumber: ticketNum,
    status: 'waiting',
    checkedInAt: nowIso,
    calledAt: null,
    completedAt: null,
    handledBy: staffUserId,
    patient: patient
      ? { id: patient.id, fullName: patient.fullName }
      : { id: appointment.patientId, fullName: 'Fictional Patient' },
    clinician: clinician
      ? {
          id: clinician.id,
          fullName: clinician.fullName,
          specialty: clinician.specialty,
          department: clinician.department,
        }
      : appointment.clinician ?? null,
  };

  mockQueue = [...mockQueue, entry];
  mockAppointments = mockAppointments.map((a) =>
    a.id === appointmentId
      ? {
          ...a,
          status: 'checked_in',
          statusHistory: [
            ...a.statusHistory,
            { status: 'checked_in', changedBy: staffUserId, changedAt: nowIso },
          ],
          updatedAt: nowIso,
        }
      : a
  );
  return entry;
}

const VALID_QUEUE_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  waiting: ['called', 'skipped'],
  called: ['in_consultation', 'skipped'],
  in_consultation: ['completed', 'skipped'],
  completed: [],
  skipped: [],
};

export function mockUpdateQueueStatus(
  queueId: string,
  nextStatus: QueueStatus,
  staffUserId = '678791a2c4b8e10012ab0050'
): QueueEntry {
  const entry = mockQueue.find((q) => q.id === queueId);
  if (!entry) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Queue entry not found.');
  }

  const allowed = VALID_QUEUE_TRANSITIONS[entry.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiClientError(
      409,
      'INVALID_STATE_TRANSITION',
      `Cannot transition queue status from "${entry.status}" to "${nextStatus}".`
    );
  }

  const nowIso = new Date().toISOString();
  const updated: QueueEntry = {
    ...entry,
    status: nextStatus,
    calledAt: nextStatus === 'called' ? nowIso : entry.calledAt ?? null,
    completedAt: nextStatus === 'completed' ? nowIso : entry.completedAt ?? null,
    handledBy: staffUserId,
  };

  mockQueue = mockQueue.map((q) => (q.id === queueId ? updated : q));

  if (nextStatus === 'completed') {
    mockAppointments = mockAppointments.map((a) =>
      a.id === entry.appointmentId
        ? {
            ...a,
            status: 'completed',
            statusHistory: [
              ...a.statusHistory,
              { status: 'completed', changedBy: staffUserId, changedAt: nowIso },
            ],
            updatedAt: nowIso,
          }
        : a
    );
  }

  return updated;
}

export function getMockReminders(appointmentId: string): ReminderRecord[] {
  return mockReminders
    .filter((r) => r.appointmentId === appointmentId)
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export function mockCreateReminder(
  appointmentId: string,
  payload: CreateReminderRequest,
  userId = '678791a2c4b8e10012ab0050'
): ReminderRecord {
  const nowIso = new Date().toISOString();
  const sentNow = Boolean(payload.sendNow);
  const record: ReminderRecord = {
    id: `678791a2c4b8e10012af${Math.floor(1000 + Math.random() * 8999)}`,
    appointmentId,
    channel: payload.channel,
    scheduledFor: payload.scheduledFor,
    status: sentNow ? 'sent' : 'pending',
    sentAt: sentNow ? nowIso : null,
    attemptCount: sentNow ? 1 : 0,
    mode: 'sandbox',
    note: payload.note?.trim() || undefined,
    createdBy: userId,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  mockReminders = [record, ...mockReminders];
  return record;
}

export function mockUpdateReminder(
  reminderId: string,
  payload: UpdateReminderRequest
): ReminderRecord {
  const existing = mockReminders.find((r) => r.id === reminderId);
  if (!existing) {
    throw new ApiClientError(404, 'NOT_FOUND', 'Reminder not found.');
  }

  const nowIso = new Date().toISOString();
  let nextStatus = existing.status;
  let nextSentAt = existing.sentAt;
  let nextAttempts = existing.attemptCount;

  if (payload.action === 'send' || payload.action === 'retry') {
    nextStatus = 'sent';
    nextSentAt = nowIso;
    nextAttempts += 1;
  } else if (payload.action === 'cancel') {
    if (existing.status === 'sent') {
      throw new ApiClientError(
        409,
        'INVALID_STATE_TRANSITION',
        'A reminder that has already been sent cannot be cancelled.'
      );
    }
    nextStatus = 'cancelled';
  }

  const updated: ReminderRecord = {
    ...existing,
    channel: payload.channel ?? existing.channel,
    scheduledFor: payload.scheduledFor ?? existing.scheduledFor,
    note: payload.note !== undefined ? payload.note.trim() || undefined : existing.note,
    status: nextStatus,
    sentAt: nextSentAt,
    attemptCount: nextAttempts,
    updatedAt: nowIso,
  };

  mockReminders = mockReminders.map((r) => (r.id === reminderId ? updated : r));
  return updated;
}

export function getMockNotes(
  appointmentId: string,
  role: UserRole
): AppointmentNote[] {
  if (role === 'patient') {
    throw new ApiClientError(
      403,
      'FORBIDDEN',
      'Patients cannot access internal appointment notes.'
    );
  }
  const notes = mockNotesByAppointment[appointmentId] ?? [];
  if (role === 'receptionist') {
    return notes.filter((n) => n.visibility === 'staff_internal');
  }
  return [...notes].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export function mockCreateNote(
  appointmentId: string,
  payload: CreateNoteRequest,
  role: UserRole,
  userId = '678791a2c4b8e10012ab0050'
): AppointmentNote {
  if (role === 'patient') {
    throw new ApiClientError(
      403,
      'FORBIDDEN',
      'Patients cannot create appointment notes.'
    );
  }
  if (role === 'receptionist' && payload.visibility === 'clinician_only') {
    throw new ApiClientError(
      403,
      'FORBIDDEN',
      'Receptionists can only create staff_internal notes.'
    );
  }

  const created: AppointmentNote = {
    id: `678791a2c4b8e10012ab${Math.floor(5000 + Math.random() * 4999)}`,
    authorId: userId,
    authorRole: role,
    visibility: payload.visibility,
    content: payload.content.trim(),
    createdAt: new Date().toISOString(),
  };

  const existing = mockNotesByAppointment[appointmentId] ?? [];
  mockNotesByAppointment[appointmentId] = [...existing, created];
  return created;
}
