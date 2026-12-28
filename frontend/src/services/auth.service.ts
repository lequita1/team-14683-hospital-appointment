import { apiRequest } from '@/lib/api';
import type {
  AuthMeData,
  AuthPayload,
  LoginRequest,
  RegisterRequest,
} from '@/types/api';

export async function loginUser(payload: LoginRequest): Promise<AuthPayload> {
  const response = await apiRequest<AuthPayload>('/auth/login', {
    method: 'POST',
    body: {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    },
  });
  return response.data;
}

export async function registerPatient(payload: RegisterRequest): Promise<AuthPayload> {
  // Never send a role field from the client; backend enforces role: "patient".
  const response = await apiRequest<AuthPayload>('/auth/register', {
    method: 'POST',
    body: {
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    },
  });
  return response.data;
}

export async function fetchCurrentUser(token: string): Promise<AuthMeData> {
  const response = await apiRequest<AuthMeData>('/auth/me', {
    method: 'GET',
    token,
    cache: 'no-store',
  });
  return response.data;
}

export async function logoutUser(token: string): Promise<void> {
  await apiRequest<null>('/auth/logout', {
    method: 'POST',
    token,
  });
}
