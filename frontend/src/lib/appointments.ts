import { isFutureIso } from '@/lib/date';
import type { Appointment } from '@/types/api';

export interface PartitionedAppointments {
  upcoming: Appointment[];
  history: Appointment[];
}

/**
 * Separates appointments into upcoming visits and complete visit history
 * (completed, cancelled, rescheduled, no_show, or past start timestamp).
 */
export function partitionAppointments(
  appointments: Appointment[]
): PartitionedAppointments {
  const upcoming: Appointment[] = [];
  const history: Appointment[] = [];

  for (const appt of appointments) {
    const isUpcomingStatus =
      appt.status === 'booked' || appt.status === 'checked_in';
    if (isUpcomingStatus && isFutureIso(appt.startAt)) {
      upcoming.push(appt);
    } else {
      history.push(appt);
    }
  }

  upcoming.sort(
    (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()
  );
  history.sort(
    (a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime()
  );

  return { upcoming, history };
}

export type TabKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/**
 * Computes the next tab index for WAI-ARIA horizontal tablist keyboard navigation.
 */
export function getNextTabIndex(
  currentIndex: number,
  key: string,
  tabCount: number
): number | null {
  if (tabCount <= 0) return null;
  switch (key) {
    case 'ArrowRight':
      return (currentIndex + 1) % tabCount;
    case 'ArrowLeft':
      return (currentIndex - 1 + tabCount) % tabCount;
    case 'Home':
      return 0;
    case 'End':
      return tabCount - 1;
    default:
      return null;
  }
}
