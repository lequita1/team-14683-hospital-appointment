import { apiRequest, shouldFallbackToMock } from '@/lib/api';
import {
  getMockNotes,
  getMockPatients,
  getMockQueue,
  getMockReminders,
  getMockStaffAppointments,
  mockCheckInAppointment,
  mockCreateNote,
  mockCreateReminder,
  mockUpdateQueueStatus,
  mockUpdateReminder,
} from '@/lib/mockData';
import type { ServiceResult } from '@/services/clinician.service';
import type {
  Appointment,
  AppointmentNote,
  AppointmentQueryParams,
  CreateNoteRequest,
  CreateReminderRequest,
  PatientQueryParams,
  PatientSummary,
  QueueEntry,
  QueueQueryParams,
  QueueStatus,
  ReminderRecord,
  UpdateReminderRequest,
  UserRole,
} from '@/types/api';

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      sp.set(key, String(val));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function listAllAppointments(
  token: string | null,
  params: AppointmentQueryParams = {},
  options: { signal?: AbortSignal } = {}
): Promise<ServiceResult<Appointment[]>> {
  const query = buildQueryString({
    status: params.status,
    clinicianId: params.clinicianId,
    patientId: params.patientId,
    from: params.from,
    to: params.to,
    page: params.page,
    limit: params.limit,
  });

  try {
    const res = await apiRequest<Appointment[]>(`/appointments${query}`, {
      method: 'GET',
      token,
      signal: options.signal,
      cache: 'no-store',
    });
    return { data: res.data, meta: res.meta, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const mocked = getMockStaffAppointments(params);
      return { data: mocked.data, meta: mocked.meta, source: 'mock' };
    }
    throw err;
  }
}

export async function getAppointmentDetails(
  token: string | null,
  appointmentId: string,
  options: { signal?: AbortSignal } = {}
): Promise<ServiceResult<Appointment>> {
  try {
    const res = await apiRequest<Appointment>(
      `/appointments/${encodeURIComponent(appointmentId)}`,
      {
        method: 'GET',
        token,
        signal: options.signal,
        cache: 'no-store',
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const found = getMockStaffAppointments({ limit: 100 }).data.find(
        (a) => a.id === appointmentId
      );
      if (found) {
        return { data: found, source: 'mock' };
      }
    }
    throw err;
  }
}

export async function searchPatients(
  token: string | null,
  params: PatientQueryParams = {},
  options: { signal?: AbortSignal } = {}
): Promise<ServiceResult<PatientSummary[]>> {
  const query = buildQueryString({
    search: params.search?.trim(),
    page: params.page,
    limit: params.limit,
  });

  try {
    const res = await apiRequest<PatientSummary[]>(`/patients${query}`, {
      method: 'GET',
      token,
      signal: options.signal,
      cache: 'no-store',
    });
    return { data: res.data, meta: res.meta, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const mocked = getMockPatients(params);
      return { data: mocked.data, meta: mocked.meta, source: 'mock' };
    }
    throw err;
  }
}

export async function listQueue(
  token: string | null,
  params: QueueQueryParams = {},
  options: { signal?: AbortSignal; clinicianIdScope?: string } = {}
): Promise<ServiceResult<QueueEntry[]>> {
  const query = buildQueryString({
    date: params.date,
    clinicianId: params.clinicianId,
    status: params.status,
    page: params.page,
    limit: params.limit,
  });

  try {
    const res = await apiRequest<QueueEntry[]>(`/queue${query}`, {
      method: 'GET',
      token,
      signal: options.signal,
      cache: 'no-store',
    });
    return { data: res.data, meta: res.meta, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const mocked = getMockQueue(params, options.clinicianIdScope);
      return { data: mocked.data, meta: mocked.meta, source: 'mock' };
    }
    throw err;
  }
}

export async function checkInAppointment(
  token: string | null,
  appointmentId: string,
  options: { staffUserId?: string } = {}
): Promise<ServiceResult<QueueEntry>> {
  try {
    const res = await apiRequest<QueueEntry>('/queue/check-in', {
      method: 'POST',
      token,
      body: { appointmentId },
    });
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: mockCheckInAppointment(appointmentId, options.staffUserId),
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function updateQueueStatus(
  token: string | null,
  queueId: string,
  status: QueueStatus,
  options: { staffUserId?: string } = {}
): Promise<ServiceResult<QueueEntry>> {
  try {
    const res = await apiRequest<QueueEntry>(
      `/queue/${encodeURIComponent(queueId)}/status`,
      {
        method: 'PATCH',
        token,
        body: { status },
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: mockUpdateQueueStatus(queueId, status, options.staffUserId),
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function listAppointmentReminders(
  token: string | null,
  appointmentId: string,
  options: { signal?: AbortSignal } = {}
): Promise<ServiceResult<ReminderRecord[]>> {
  try {
    const res = await apiRequest<ReminderRecord[]>(
      `/appointments/${encodeURIComponent(appointmentId)}/reminders`,
      {
        method: 'GET',
        token,
        signal: options.signal,
        cache: 'no-store',
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return { data: getMockReminders(appointmentId), source: 'mock' };
    }
    throw err;
  }
}

export async function createAppointmentReminder(
  token: string | null,
  appointmentId: string,
  payload: CreateReminderRequest,
  options: { staffUserId?: string } = {}
): Promise<ServiceResult<ReminderRecord>> {
  try {
    const res = await apiRequest<ReminderRecord>(
      `/appointments/${encodeURIComponent(appointmentId)}/reminders`,
      {
        method: 'POST',
        token,
        body: {
          channel: payload.channel,
          scheduledFor: payload.scheduledFor,
          ...(payload.sendNow !== undefined ? { sendNow: payload.sendNow } : {}),
          ...(payload.note?.trim() ? { note: payload.note.trim() } : {}),
        },
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: mockCreateReminder(appointmentId, payload, options.staffUserId),
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function updateReminder(
  token: string | null,
  reminderId: string,
  payload: UpdateReminderRequest
): Promise<ServiceResult<ReminderRecord>> {
  try {
    const res = await apiRequest<ReminderRecord>(
      `/reminders/${encodeURIComponent(reminderId)}`,
      {
        method: 'PATCH',
        token,
        body: {
          ...(payload.channel ? { channel: payload.channel } : {}),
          ...(payload.scheduledFor ? { scheduledFor: payload.scheduledFor } : {}),
          ...(payload.action ? { action: payload.action } : {}),
          ...(payload.note !== undefined ? { note: payload.note.trim() } : {}),
        },
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: mockUpdateReminder(reminderId, payload),
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function listAppointmentNotes(
  token: string | null,
  appointmentId: string,
  options: { signal?: AbortSignal; role?: UserRole } = {}
): Promise<ServiceResult<AppointmentNote[]>> {
  try {
    const res = await apiRequest<AppointmentNote[]>(
      `/appointments/${encodeURIComponent(appointmentId)}/notes`,
      {
        method: 'GET',
        token,
        signal: options.signal,
        cache: 'no-store',
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: getMockNotes(appointmentId, options.role ?? 'receptionist'),
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function createAppointmentNote(
  token: string | null,
  appointmentId: string,
  payload: CreateNoteRequest,
  options: { role?: UserRole; userId?: string } = {}
): Promise<ServiceResult<AppointmentNote>> {
  try {
    const res = await apiRequest<AppointmentNote>(
      `/appointments/${encodeURIComponent(appointmentId)}/notes`,
      {
        method: 'POST',
        token,
        body: {
          visibility: payload.visibility,
          content: payload.content.trim(),
        },
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: mockCreateNote(
          appointmentId,
          payload,
          options.role ?? 'receptionist',
          options.userId
        ),
        source: 'mock',
      };
    }
    throw err;
  }
}
