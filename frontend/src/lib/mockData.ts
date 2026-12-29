import { ApiClientError } from '@/lib/api';
import type {
  ApiMeta,
  Appointment,
  AppointmentQueryParams,
  BookAppointmentRequest,
  CancelAppointmentRequest,
  Clinician,
  ClinicianQueryParams,
  RescheduleAppointmentRequest,
  Slot,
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

let mockSlots: Slot[] = createInitialMockSlots();
let mockAppointments: Appointment[] = createInitialMockAppointments(mockSlots);

export function resetMockStore(): void {
  mockSlots = createInitialMockSlots();
  mockAppointments = createInitialMockAppointments(mockSlots);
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
