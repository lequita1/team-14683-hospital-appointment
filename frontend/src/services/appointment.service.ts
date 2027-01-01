import { apiRequest, shouldFallbackToMock } from '@/lib/api';
import {
  getMockAppointments,
  mockBookAppointment,
  mockCancelAppointment,
  mockRescheduleAppointment,
} from '@/lib/mockData';
import type { ServiceResult } from '@/services/clinician.service';
import type {
  Appointment,
  AppointmentQueryParams,
  BookAppointmentRequest,
  CancelAppointmentRequest,
  RescheduleAppointmentRequest,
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

export async function listMyAppointments(
  token: string | null,
  params: AppointmentQueryParams = {},
  options: { useMockOnly?: boolean; patientId?: string; signal?: AbortSignal } = {}
): Promise<ServiceResult<Appointment[]>> {
  const mockParams = { ...params, patientId: options.patientId };

  if (options.useMockOnly) {
    const mocked = getMockAppointments(mockParams);
    return {
      data: mocked.data,
      meta: mocked.meta,
      source: 'mock',
    };
  }

  const query = buildQueryString({
    status: params.status,
    from: params.from,
    to: params.to,
    page: params.page,
    limit: params.limit,
  });

  try {
    const res = await apiRequest<Appointment[]>(`/appointments/me${query}`, {
      method: 'GET',
      token,
      signal: options.signal,
      cache: 'no-store',
    });
    return {
      data: res.data,
      meta: res.meta,
      source: 'api',
    };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const mocked = getMockAppointments(mockParams);
      return {
        data: mocked.data,
        meta: mocked.meta,
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function bookAppointment(
  token: string | null,
  payload: BookAppointmentRequest,
  options: { useMockOnly?: boolean; userId?: string; patientId?: string } = {}
): Promise<ServiceResult<Appointment>> {
  if (options.useMockOnly) {
    const created = mockBookAppointment(
      payload,
      options.userId ?? 'demo-user',
      options.patientId
    );
    return { data: created, source: 'mock' };
  }

  try {
    const res = await apiRequest<Appointment>('/appointments', {
      method: 'POST',
      token,
      body: {
        clinicianId: payload.clinicianId,
        slotId: payload.slotId,
        ...(payload.patientId ? { patientId: payload.patientId } : {}),
        ...(payload.reasonForVisit?.trim()
          ? { reasonForVisit: payload.reasonForVisit.trim() }
          : {}),
      },
    });
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const created = mockBookAppointment(
        payload,
        options.userId ?? 'demo-user',
        options.patientId
      );
      return { data: created, source: 'mock' };
    }
    throw err;
  }
}

export async function rescheduleAppointment(
  token: string | null,
  appointmentId: string,
  payload: RescheduleAppointmentRequest,
  options: { useMockOnly?: boolean; userId?: string } = {}
): Promise<ServiceResult<Appointment>> {
  if (options.useMockOnly) {
    const updated = mockRescheduleAppointment(
      appointmentId,
      payload,
      options.userId ?? 'demo-user'
    );
    return { data: updated, source: 'mock' };
  }

  try {
    const res = await apiRequest<Appointment>(
      `/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
      {
        method: 'PATCH',
        token,
        body: {
          newSlotId: payload.newSlotId,
          ...(payload.reason?.trim() ? { reason: payload.reason.trim() } : {}),
        },
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const updated = mockRescheduleAppointment(
        appointmentId,
        payload,
        options.userId ?? 'demo-user'
      );
      return { data: updated, source: 'mock' };
    }
    throw err;
  }
}

export async function cancelAppointment(
  token: string | null,
  appointmentId: string,
  payload: CancelAppointmentRequest,
  options: { useMockOnly?: boolean; userId?: string } = {}
): Promise<ServiceResult<Appointment>> {
  if (options.useMockOnly) {
    const updated = mockCancelAppointment(
      appointmentId,
      payload,
      options.userId ?? 'demo-user'
    );
    return { data: updated, source: 'mock' };
  }

  try {
    const res = await apiRequest<Appointment>(
      `/appointments/${encodeURIComponent(appointmentId)}/cancel`,
      {
        method: 'PATCH',
        token,
        body: {
          ...(payload.reason?.trim() ? { reason: payload.reason.trim() } : {}),
        },
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const updated = mockCancelAppointment(
        appointmentId,
        payload,
        options.userId ?? 'demo-user'
      );
      return { data: updated, source: 'mock' };
    }
    throw err;
  }
}
