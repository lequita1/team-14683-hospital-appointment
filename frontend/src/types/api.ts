/**
 * Shared TypeScript types aligned with /docs/api-contract.md (v1).
 */

export interface ApiMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
  meta?: ApiMeta;
}

export interface ApiErrorDetail {
  field: string;
  issue: string;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: ApiErrorDetail[];
}

export interface ApiError {
  success: false;
  error: ApiErrorBody;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export type UserRole = 'patient' | 'receptionist' | 'clinician';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  patientId?: string;
  clinicianId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthPayload {
  token: string;
  user: AuthUser;
}

export interface AuthMeData {
  user: AuthUser;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface HealthStatusData {
  status: 'ok';
  timestamp: string;
  dbStatus: 'connected' | 'connecting' | 'disconnecting' | 'disconnected' | 'unknown';
}

export interface Clinician {
  id: string;
  userId?: string;
  fullName: string;
  specialty: string;
  department: string;
  bio?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClinicianQueryParams {
  search?: string;
  specialty?: string;
  department?: string;
  page?: number;
  limit?: number;
}

export type SlotStatus = 'available' | 'booked' | 'blocked';

export interface Slot {
  id: string;
  clinicianId: string;
  scheduleId?: string;
  startAt: string;
  endAt: string;
  status: SlotStatus;
  activeAppointmentId?: string | null;
  version?: number;
}

export interface SlotQueryParams {
  from?: string;
  to?: string;
  status?: SlotStatus;
}

export type AppointmentStatus =
  | 'booked'
  | 'checked_in'
  | 'completed'
  | 'cancelled'
  | 'rescheduled'
  | 'no_show';

export interface StatusHistoryEntry {
  status: AppointmentStatus;
  changedBy: string;
  reason?: string;
  changedAt: string;
}

export interface ReminderSummary {
  channel: 'email' | 'sms' | 'in_app';
  scheduledFor: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  sentAt?: string;
}

/**
 * Patient-facing appointment shape per docs/api-contract.md.
 * Staff-only `notes` are intentionally excluded.
 */
export interface Appointment {
  id: string;
  patientId: string;
  clinicianId: string;
  slotId: string;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  reasonForVisit?: string;
  statusHistory: StatusHistoryEntry[];
  reminder?: ReminderSummary;
  clinician?: Pick<Clinician, 'id' | 'fullName' | 'specialty' | 'department'>;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentQueryParams {
  status?: AppointmentStatus;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface BookAppointmentRequest {
  clinicianId: string;
  slotId: string;
  reasonForVisit?: string;
}

export interface RescheduleAppointmentRequest {
  newSlotId: string;
  reason?: string;
}

export interface CancelAppointmentRequest {
  reason?: string;
}
