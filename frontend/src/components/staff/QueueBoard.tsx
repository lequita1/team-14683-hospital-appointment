'use client';

import { useState } from 'react';
import { QueueStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { CardListSkeleton } from '@/components/ui/Skeleton';
import { formatTime } from '@/lib/date';
import { getAllowedQueueNextStatuses } from '@/lib/staffStats';
import type { QueueEntry, QueueStatus } from '@/types/api';

export interface QueueBoardProps {
  entries: QueueEntry[];
  loading?: boolean;
  onTransition: (entry: QueueEntry, nextStatus: QueueStatus) => Promise<void>;
  emptyTitle?: string;
  emptyDescription?: string;
  showClinicianColumn?: boolean;
}

const STATUS_FILTER_OPTIONS: Array<{ value: QueueStatus | 'all'; label: string }> = [
  { value: 'all', label: 'All Tickets' },
  { value: 'waiting', label: 'Waiting' },
  { value: 'called', label: 'Called' },
  { value: 'in_consultation', label: 'In Consultation' },
  { value: 'completed', label: 'Completed' },
  { value: 'skipped', label: 'Skipped' },
];

const TRANSITION_LABELS: Record<QueueStatus, string> = {
  waiting: 'Waiting',
  called: 'Call Patient',
  in_consultation: 'Start Consultation',
  completed: 'Complete Visit',
  skipped: 'Skip',
};

export function QueueBoard({
  entries,
  loading = false,
  onTransition,
  emptyTitle = 'Queue is currently empty',
  emptyDescription = 'Checked-in appointments will appear here in arrival order.',
  showClinicianColumn = true,
}: QueueBoardProps) {
  const [statusFilter, setStatusFilter] = useState<QueueStatus | 'all'>('all');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const filteredEntries =
    statusFilter === 'all'
      ? entries
      : entries.filter((item) => item.status === statusFilter);

  async function handleAction(entry: QueueEntry, nextStatus: QueueStatus) {
    setUpdatingId(entry.id);
    try {
      await onTransition(entry, nextStatus);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Filter queue by status"
        className="flex flex-wrap gap-2"
      >
        {STATUS_FILTER_OPTIONS.map((option) => {
          const isSelected = statusFilter === option.value;
          const count =
            option.value === 'all'
              ? entries.length
              : entries.filter((e) => e.status === option.value).length;

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setStatusFilter(option.value)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                isSelected
                  ? 'border-[#18a8d2] bg-[#ddf6fc] text-[#17324d] shadow-2xs'
                  : 'border-[#dce8f0] bg-white text-[#526476] hover:bg-[#f2fafd]'
              }`}
            >
              {option.label} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <CardListSkeleton rows={3} />
      ) : filteredEntries.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const allowedNext = getAllowedQueueNextStatuses(entry.status);
            const isBusy = updatingId === entry.id;

            return (
              <article
                key={entry.id}
                aria-label={`Queue ticket ${entry.ticketNumber}`}
                className="card-interactive rounded-[18px] border border-[#dce8f0] bg-white p-5 shadow-xs"
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 min-w-16 items-center justify-center rounded-2xl bg-[#ddf6fc] px-3 text-sm font-bold text-[#0e7fa3]">
                      {entry.ticketNumber}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[#17324d]">
                          {entry.patient?.fullName ??
                            `Appointment #${entry.appointmentId.slice(-6)}`}
                        </h3>
                        <QueueStatusBadge status={entry.status} />
                      </div>
                      <p className="text-xs text-[#526476]">
                        Checked in at {formatTime(entry.checkedInAt)} &middot; Date{' '}
                        {entry.queueDate}
                        {entry.calledAt ? ` · Called ${formatTime(entry.calledAt)}` : ''}
                      </p>
                      {showClinicianColumn && (
                        <p className="text-xs font-medium text-[#718497]">
                          Clinician:{' '}
                          <span className="text-[#17324d]">
                            {entry.clinician?.fullName ??
                              `#${entry.clinicianId.slice(-6)}`}
                          </span>
                          {entry.clinician?.department
                            ? ` (${entry.clinician.department})`
                            : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  {allowedNext.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      {allowedNext.map((nextStatus) => {
                        const isSkip = nextStatus === 'skipped';
                        return (
                          <Button
                            key={nextStatus}
                            variant={
                              isSkip
                                ? 'outline'
                                : nextStatus === 'completed'
                                  ? 'teal'
                                  : 'primary'
                            }
                            size="sm"
                            isLoading={isBusy}
                            disabled={isBusy}
                            onClick={() => void handleAction(entry, nextStatus)}
                          >
                            {TRANSITION_LABELS[nextStatus]}
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
