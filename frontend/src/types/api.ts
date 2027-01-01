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

export interface PatientSummary {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
}

export interface PatientQueryParams {
  search?: string;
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

export type ReminderChannel = 'email' | 'sms' | 'in_app';
export type ReminderStatus = 'pending' | 'sent' | 'failed' | 'cancelled';

export interface ReminderSummary {
  channel: ReminderChannel;
  scheduledFor: string;
  status: ReminderStatus;
  sentAt?: string;
}

export interface ReminderRecord {
  id: string;
  appointmentId: string;
  channel: ReminderChannel;
  scheduledFor: string;
  status: ReminderStatus;
  sentAt: string | null;
  attemptCount: number;
  mode: 'sandbox';
  note?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReminderRequest {
  channel: ReminderChannel;
  scheduledFor: string;
  sendNow?: boolean;
  note?: string;
}

export type ReminderAction = 'send' | 'retry' | 'cancel';

export interface UpdateReminderRequest {
  channel?: ReminderChannel;
  scheduledFor?: string;
  action?: ReminderAction;
  note?: string;
}

export type NoteVisibility = 'clinician_only' | 'staff_internal';

export interface AppointmentNote {
  id: string;
  authorId: string;
  authorRole: 'clinician' | 'receptionist';
  visibility: NoteVisibility;
  content: string;
  createdAt: string;
}

export interface CreateNoteRequest {
  visibility: NoteVisibility;
  content: string;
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
  clinician?: Pick<Clinician, 'id' | 'fullName' | 'specialty' | 'department'> | null;
  patient?: Pick<PatientSummary, 'id' | 'fullName' | 'email'> | null;
  createdAt: string;
  updatedAt: string;
}

export interface AppointmentQueryParams {
  status?: AppointmentStatus;
  clinicianId?: string;
  patientId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface BookAppointmentRequest {
  clinicianId: string;
  slotId: string;
  patientId?: string;
  reasonForVisit?: string;
}

export interface RescheduleAppointmentRequest {
  newSlotId: string;
  reason?: string;
}

export interface CancelAppointmentRequest {
  reason?: string;
}

export type QueueStatus =
  | 'waiting'
  | 'called'
  | 'in_consultation'
  | 'completed'
  | 'skipped';

export interface QueueEntry {
  id: string;
  appointmentId: string;
  clinicianId: string;
  queueDate: string;
  ticketNumber: string;
  status: QueueStatus;
  checkedInAt: string;
  calledAt?: string | null;
  completedAt?: string | null;
  handledBy: string;
  patient?: { id: string; fullName: string } | null;
  clinician?: Pick<Clinician, 'id' | 'fullName' | 'specialty' | 'department'> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface QueueQueryParams {
  date?: string;
  clinicianId?: string;
  status?: QueueStatus;
  page?: number;
  limit?: number;
}
