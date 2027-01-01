import type { ReactNode } from 'react';
import type { AppointmentStatus, QueueStatus, ReminderStatus } from '@/types/api';

export type BadgeTone = 'neutral' | 'info' | 'teal' | 'success' | 'warning' | 'danger';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-slate-200 bg-slate-100 text-[#17324d]',
  info: 'border-[#aee6f6] bg-[#ddf6fc] text-[#17324d]',
  teal: 'border-[#9fe0d5] bg-[#e6f9f6] text-[#135c51]',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  danger: 'border-red-200 bg-red-50 text-red-900',
};

export function Badge({
  tone = 'neutral',
  pulseDot = false,
  className = '',
  children,
}: {
  tone?: BadgeTone;
  pulseDot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${TONE_CLASSES[tone]} ${className}`.trim()}
    >
      {pulseDot && (
        <span
          aria-hidden="true"
          className="h-1.5 w-1.5 animate-pulse rounded-full bg-current"
        />
      )}
      {children}
    </span>
  );
}

const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; tone: BadgeTone }
> = {
  booked: { label: 'Booked', tone: 'info' },
  checked_in: { label: 'Checked In', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
  rescheduled: { label: 'Rescheduled', tone: 'neutral' },
  no_show: { label: 'No Show', tone: 'danger' },
};

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const meta = APPOINTMENT_STATUS_META[status] ?? {
    label: status,
    tone: 'neutral' as BadgeTone,
  };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

const QUEUE_STATUS_META: Record<
  QueueStatus,
  { label: string; tone: BadgeTone; pulseDot?: boolean }
> = {
  waiting: { label: 'Waiting', tone: 'warning', pulseDot: true },
  called: { label: 'Called', tone: 'info', pulseDot: true },
  in_consultation: { label: 'In Consultation', tone: 'teal', pulseDot: true },
  completed: { label: 'Completed', tone: 'success' },
  skipped: { label: 'Skipped', tone: 'neutral' },
};

export function QueueStatusBadge({ status }: { status: QueueStatus }) {
  const meta = QUEUE_STATUS_META[status] ?? {
    label: status,
    tone: 'neutral' as BadgeTone,
  };
  return (
    <Badge tone={meta.tone} pulseDot={meta.pulseDot}>
      {meta.label}
    </Badge>
  );
}

const REMINDER_STATUS_META: Record<
  ReminderStatus,
  { label: string; tone: BadgeTone }
> = {
  pending: { label: 'Scheduled', tone: 'info' },
  sent: { label: 'Sent', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export function ReminderStatusBadge({ status }: { status: ReminderStatus }) {
  const meta = REMINDER_STATUS_META[status] ?? {
    label: status,
    tone: 'neutral' as BadgeTone,
  };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
