import { AppointmentStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDateLong, formatTimeRange } from '@/lib/date';
import type { Appointment, Clinician } from '@/types/api';

export interface AppointmentCardProps {
  appointment: Appointment;
  clinicianLookup?: Record<string, Clinician>;
  onReschedule?: (appointment: Appointment) => void;
  onCancel?: (appointment: Appointment) => void;
  compact?: boolean;
}

export function AppointmentCard({
  appointment,
  clinicianLookup,
  onReschedule,
  onCancel,
  compact = false,
}: AppointmentCardProps) {
  const clinicianInfo =
    appointment.clinician ?? clinicianLookup?.[appointment.clinicianId];
  const canModify = appointment.status === 'booked';

  return (
    <article
      aria-label={`Appointment with ${clinicianInfo?.fullName ?? 'clinician'} on ${formatDateLong(appointment.startAt)}`}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              {clinicianInfo?.fullName ?? `Clinician #${appointment.clinicianId.slice(-6)}`}
            </h3>
            <AppointmentStatusBadge status={appointment.status} />
          </div>
          {clinicianInfo && (
            <p className="text-sm text-slate-600">
              {clinicianInfo.specialty} &middot; {clinicianInfo.department}
            </p>
          )}
        </div>

        <div className="text-sm sm:text-right">
          <p className="font-semibold text-slate-900">
            {formatDateLong(appointment.startAt)}
          </p>
          <p className="text-slate-600">
            {formatTimeRange(appointment.startAt, appointment.endAt)}
          </p>
        </div>
      </div>

      {!compact && appointment.reasonForVisit && (
        <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
          <span className="font-medium text-slate-900">Reason for visit:</span>{' '}
          {appointment.reasonForVisit}
        </div>
      )}

      {!compact && (onReschedule || onCancel) && canModify && (
        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-200 pt-3">
          {onReschedule && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onReschedule(appointment)}
            >
              Reschedule
            </Button>
          )}
          {onCancel && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => onCancel(appointment)}
            >
              Cancel Appointment
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
