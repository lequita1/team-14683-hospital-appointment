import { ApiClientError, apiRequest } from '@/lib/api';
import {
  getMockClinicianById,
  getMockClinicians,
  getMockSlotsForClinician,
  getMockSpecialties,
} from '@/lib/mockData';
import type {
  ApiMeta,
  Clinician,
  ClinicianQueryParams,
  Slot,
  SlotQueryParams,
} from '@/types/api';

export interface ServiceResult<T> {
  data: T;
  meta?: ApiMeta;
  source: 'api' | 'mock';
}

function shouldFallbackToMock(err: unknown): boolean {
  if (!(err instanceof ApiClientError)) return false;
  return (
    err.status === 404 ||
    err.code === 'NETWORK_ERROR' ||
    err.code === 'REQUEST_TIMEOUT'
  );
}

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

export async function listClinicians(
  params: ClinicianQueryParams = {},
  options: { useMockOnly?: boolean; signal?: AbortSignal } = {}
): Promise<ServiceResult<Clinician[]>> {
  if (options.useMockOnly) {
    return {
      data: getMockClinicians(params),
      source: 'mock',
    };
  }

  const query = buildQueryString({
    search: params.search?.trim(),
    specialty: params.specialty,
    department: params.department,
    page: params.page,
    limit: params.limit,
  });

  try {
    const res = await apiRequest<Clinician[]>(`/clinicians${query}`, {
      method: 'GET',
      signal: options.signal,
    });
    return {
      data: res.data,
      meta: res.meta,
      source: 'api',
    };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: getMockClinicians(params),
        source: 'mock',
      };
    }
    throw err;
  }
}

export async function getClinicianById(
  id: string,
  options: { useMockOnly?: boolean; signal?: AbortSignal } = {}
): Promise<ServiceResult<Clinician>> {
  if (options.useMockOnly) {
    const found = getMockClinicianById(id);
    if (!found) {
      throw new ApiClientError(404, 'NOT_FOUND', 'Clinician not found.');
    }
    return { data: found, source: 'mock' };
  }

  try {
    const res = await apiRequest<Clinician>(`/clinicians/${encodeURIComponent(id)}`, {
      method: 'GET',
      signal: options.signal,
    });
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      const found = getMockClinicianById(id);
      if (found) {
        return { data: found, source: 'mock' };
      }
    }
    throw err;
  }
}

export async function listSpecialties(
  options: { useMockOnly?: boolean; signal?: AbortSignal } = {}
): Promise<ServiceResult<string[]>> {
  if (options.useMockOnly) {
    return { data: getMockSpecialties(), source: 'mock' };
  }

  try {
    const res = await apiRequest<string[]>('/specialties', {
      method: 'GET',
      signal: options.signal,
    });
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return { data: getMockSpecialties(), source: 'mock' };
    }
    throw err;
  }
}

export async function listClinicianSlots(
  clinicianId: string,
  params: SlotQueryParams = {},
  options: { useMockOnly?: boolean; signal?: AbortSignal } = {}
): Promise<ServiceResult<Slot[]>> {
  if (options.useMockOnly) {
    return {
      data: getMockSlotsForClinician(clinicianId, params),
      source: 'mock',
    };
  }

  const query = buildQueryString({
    from: params.from,
    to: params.to,
    status: params.status ?? 'available',
  });

  try {
    const res = await apiRequest<Slot[]>(
      `/clinicians/${encodeURIComponent(clinicianId)}/slots${query}`,
      {
        method: 'GET',
        signal: options.signal,
        cache: 'no-store',
      }
    );
    return { data: res.data, source: 'api' };
  } catch (err) {
    if (shouldFallbackToMock(err)) {
      return {
        data: getMockSlotsForClinician(clinicianId, params),
        source: 'mock',
      };
    }
    throw err;
  }
}
