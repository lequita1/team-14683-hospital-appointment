import { isFutureIso, toLocalDateKey } from '@/lib/date';
import type { Appointment, QueueEntry, QueueStatus } from '@/types/api';

export interface ReceptionistMetrics {
  totalAppointments: number;
  todaysAppointments: number;
  waitingPatients: number;
  completedAppointments: number;
  upcomingAppointments: number;
}

export interface ClinicianMetrics {
  todaysAppointments: number;
  waitingPatients: number;
  inConsultation: number;
  completedAppointments: number;
}

export function computeReceptionistMetrics(
  appointments: Appointment[],
  queue: QueueEntry[],
  todayKey = toLocalDateKey(new Date().toISOString())
): ReceptionistMetrics {
  return {
    totalAppointments: appointments.length,
    todaysAppointments: appointments.filter(
      (appt) => toLocalDateKey(appt.startAt) === todayKey
    ).length,
    waitingPatients: queue.filter(
      (entry) => entry.status === 'waiting' || entry.status === 'called'
    ).length,
    completedAppointments: appointments.filter(
      (appt) => appt.status === 'completed'
    ).length,
    upcomingAppointments: appointments.filter(
      (appt) =>
        (appt.status === 'booked' || appt.status === 'checked_in') &&
        isFutureIso(appt.startAt)
    ).length,
  };
}

export function computeClinicianMetrics(
  appointments: Appointment[],
  queue: QueueEntry[],
  todayKey = toLocalDateKey(new Date().toISOString())
): ClinicianMetrics {
  return {
    todaysAppointments: appointments.filter(
      (appt) => toLocalDateKey(appt.startAt) === todayKey
    ).length,
    waitingPatients: queue.filter(
      (entry) => entry.status === 'waiting' || entry.status === 'called'
    ).length,
    inConsultation: queue.filter((entry) => entry.status === 'in_consultation')
      .length,
    completedAppointments: appointments.filter(
      (appt) => appt.status === 'completed'
    ).length,
  };
}

const NEXT_QUEUE_TRANSITIONS: Record<QueueStatus, QueueStatus[]> = {
  waiting: ['called', 'skipped'],
  called: ['in_consultation', 'skipped'],
  in_consultation: ['completed', 'skipped'],
  completed: [],
  skipped: [],
};

export function getAllowedQueueNextStatuses(current: QueueStatus): QueueStatus[] {
  return NEXT_QUEUE_TRANSITIONS[current] ?? [];
}

export function filterStaffAppointmentsBySearch(
  appointments: Appointment[],
  rawSearch: string
): Appointment[] {
  const query = rawSearch.trim().toLowerCase();
  if (!query) return appointments;

  return appointments.filter((appt) => {
    const haystack = [
      appt.id,
      appt.patient?.fullName ?? '',
      appt.patient?.email ?? '',
      appt.clinician?.fullName ?? '',
      appt.clinician?.specialty ?? '',
      appt.clinician?.department ?? '',
      appt.reasonForVisit ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });
}
