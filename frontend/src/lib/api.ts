import type { ApiErrorBody, ApiResponse, ApiSuccess, HealthStatusData } from '@/types/api';

const DEFAULT_TIMEOUT_MS = 8000;

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const base = configured && configured.length > 0 ? configured : 'http://localhost:5000/api/v1';
  return base.replace(/\/+$/, '');
}

export function isMockFallbackEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK?.trim().toLowerCase() === 'true';
}

export function shouldFallbackToMock(err: unknown): boolean {
  if (!isMockFallbackEnabled()) return false;
  if (!(err instanceof ApiClientError)) return false;
  return (
    err.status === 404 ||
    err.code === 'NETWORK_ERROR' ||
    err.code === 'REQUEST_TIMEOUT'
  );
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorBody['details'];

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiErrorBody['details']
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, 'headers' | 'body'> {
  token?: string | null;
  timeoutMs?: number;
  headers?: HeadersInit;
  body?: unknown;
}

/**
 * Typed fetch wrapper for the TEAM-14683 REST API (/api/v1).
 * Handles timeouts, network failures, bearer token headers, and JSON envelopes.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiSuccess<T>> {
  const {
    token,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers: customHeaders,
    body,
    signal: externalSignal,
    ...rest
  } = options;

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;

  const controller = new AbortController();
  let timedOut = false;

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new ApiClientError(0, 'REQUEST_ABORTED', 'Request was cancelled.');
    }
    externalSignal.addEventListener('abort', forwardAbort, { once: true });
  }

  const headers = new Headers(customHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    const response = await fetch(url, {
      ...rest,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    let payload: ApiResponse<T> | null = null;
    try {
      payload = (await response.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }

    if (!response.ok || !payload || payload.success === false) {
      const errBody = payload && payload.success === false ? payload.error : null;
      throw new ApiClientError(
        response.status,
        errBody?.code || 'REQUEST_FAILED',
        errBody?.message || `Request failed with status ${response.status}.`,
        errBody?.details
      );
    }

    return payload;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError(
        0,
        timedOut ? 'REQUEST_TIMEOUT' : 'REQUEST_ABORTED',
        timedOut
          ? 'The API request timed out. Please check if the backend server is running.'
          : 'Request was cancelled.'
      );
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the API server. Verify the backend is running and CORS is configured.'
    );
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', forwardAbort);
    }
  }
}

export function checkApiHealth(signal?: AbortSignal): Promise<ApiSuccess<HealthStatusData>> {
  return apiRequest<HealthStatusData>('/health', {
    method: 'GET',
    cache: 'no-store',
    signal,
  });
}
