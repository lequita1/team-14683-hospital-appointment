'use client';

import { NotesPanel } from '@/components/staff/NotesPanel';
import { AppointmentStatusBadge, ReminderStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { formatDateLong, formatDateTime, formatTimeRange } from '@/lib/date';
import type { Appointment } from '@/types/api';

export interface AppointmentDetailsModalProps {
  appointment: Appointment | null;
  role: 'receptionist' | 'clinician';
  onClose: () => void;
  onCheckIn?: (appointment: Appointment) => void;
  onOpenReminders?: (appointment: Appointment) => void;
  onCancel?: (appointment: Appointment) => void;
}

export function AppointmentDetailsModal({
  appointment,
  role,
  onClose,
  onCheckIn,
  onOpenReminders,
  onCancel,
}: AppointmentDetailsModalProps) {
  return (
    <Modal
      isOpen={Boolean(appointment)}
      onClose={onClose}
      size="lg"
      title="Appointment Details"
      description={
        appointment
          ? `Reference ID: ${appointment.id}`
          : undefined
      }
    >
      {appointment && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f8fcfd] p-4 border border-[#e3eef5]">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-semibold text-[#17324d]">
                  {appointment.patient?.fullName ??
                    `Patient #${appointment.patientId.slice(-6)}`}
                </p>
                <AppointmentStatusBadge status={appointment.status} />
              </div>
              {appointment.patient?.email && (
                <p className="text-xs text-[#526476]">
                  {appointment.patient.email}
                </p>
              )}
              <p className="text-xs text-[#526476]">
                Clinician:{' '}
                <strong className="text-[#17324d]">
                  {appointment.clinician?.fullName ??
                    `#${appointment.clinicianId.slice(-6)}`}
                </strong>
                {appointment.clinician?.specialty
                  ? ` · ${appointment.clinician.specialty}`
                  : ''}
              </p>
            </div>

            <div className="text-sm sm:text-right">
              <p className="font-semibold text-[#17324d]">
                {formatDateLong(appointment.startAt)}
              </p>
              <p className="text-xs text-[#526476]">
                {formatTimeRange(appointment.startAt, appointment.endAt)}
              </p>
            </div>
          </div>

          {appointment.reasonForVisit && (
            <div className="rounded-xl border border-[#e3eef5] bg-white px-4 py-3 text-sm">
              <span className="font-semibold text-[#17324d]">
                Reason for visit:
              </span>{' '}
              <span className="text-[#526476]">{appointment.reasonForVisit}</span>
            </div>
          )}

          {appointment.reminder && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e3eef5] bg-white px-4 py-3 text-sm">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#718497]">
                  Latest Reminder Summary
                </p>
                <p className="text-xs text-[#526476]">
                  Channel: <strong className="uppercase">{appointment.reminder.channel}</strong> &middot; Scheduled{' '}
                  {formatDateTime(appointment.reminder.scheduledFor)}
                </p>
              </div>
              <ReminderStatusBadge status={appointment.reminder.status} />
            </div>
          )}

          {role === 'receptionist' && (
            <div className="flex flex-wrap gap-2">
              {onCheckIn && appointment.status === 'booked' && (
                <Button size="sm" onClick={() => onCheckIn(appointment)}>
                  Check In Patient
                </Button>
              )}
              {onOpenReminders && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onOpenReminders(appointment)}
                >
                  Manage Reminders
                </Button>
              )}
              {onCancel &&
                (appointment.status === 'booked' ||
                  appointment.status === 'checked_in') && (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => onCancel(appointment)}
                  >
                    Cancel Appointment
                  </Button>
                )}
            </div>
          )}

          {appointment.statusHistory.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#718497]">
                Status Timeline
              </h3>
              <ul className="space-y-1.5 text-xs text-[#526476]">
                {appointment.statusHistory.map((entry, idx) => (
                  <li
                    key={`${entry.status}-${entry.changedAt}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#f8fcfd] px-3 py-1.5"
                  >
                    <span className="font-semibold capitalize text-[#17324d]">
                      {entry.status.replace('_', ' ')}
                      {entry.reason ? ` — ${entry.reason}` : ''}
                    </span>
                    <span>{formatDateTime(entry.changedAt)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t border-[#e8f1f6] pt-4">
            <NotesPanel appointmentId={appointment.id} role={role} />
          </div>
        </div>
      )}
    </Modal>
  );
}
