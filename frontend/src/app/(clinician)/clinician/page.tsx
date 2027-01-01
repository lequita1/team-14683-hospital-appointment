'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardShell, type SidebarItem } from '@/components/layout/DashboardShell';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AppointmentDetailsModal } from '@/components/staff/AppointmentDetailsModal';
import { QueueBoard } from '@/components/staff/QueueBoard';
import { Alert } from '@/components/ui/Alert';
import { AppointmentStatusBadge, Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { Carousel } from '@/components/ui/Carousel';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { CardListSkeleton, StatCardSkeletonGrid } from '@/components/ui/Skeleton';
import { StatCard } from '@/components/ui/StatCard';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateLong, formatTimeRange } from '@/lib/date';
import {
  computeClinicianMetrics,
  filterStaffAppointmentsBySearch,
} from '@/lib/staffStats';
import { listMyAppointments } from '@/services/appointment.service';
import { listQueue, updateQueueStatus } from '@/services/staff.service';
import type {
  ApiMeta,
  Appointment,
  AppointmentStatus,
  QueueEntry,
  QueueStatus,
} from '@/types/api';

type ClinicianView = 'overview' | 'schedule' | 'queue' | 'profile';

const VALID_VIEWS = new Set<ClinicianView>([
  'overview',
  'schedule',
  'queue',
  'profile',
]);

function ClinicianDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token } = useAuth();
  const { pushToast } = useToast();

  const rawView = searchParams.get('view') as ClinicianView | null;
  const activeView: ClinicianView =
    rawView && VALID_VIEWS.has(rawView) ? rawView : 'overview';

  function setActiveView(view: ClinicianView) {
    const nextUrl =
      view === 'overview' ? '/clinician' : `/clinician?view=${view}`;
    router.replace(nextUrl, { scroll: false });
  }

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [appointmentsMeta, setAppointmentsMeta] = useState<ApiMeta | undefined>(
    undefined
  );
  const [queue, setQueue] = useState<QueueEntry[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [usingMockFallback, setUsingMockFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  const [detailTarget, setDetailTarget] = useState<Appointment | null>(null);
  const [callingNext, setCallingNext] = useState(false);

  const loadSchedule = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const res = await listMyAppointments(
          token,
          {
            status: statusFilter || undefined,
            from: fromDate || undefined,
            to: toDate || undefined,
            page,
            limit: 12,
          },
          { signal }
        );
        if (signal?.aborted) return;
        setAppointments(res.data);
        setAppointmentsMeta(res.meta);
        if (res.source === 'mock') setUsingMockFallback(true);
        setError(null);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load your assigned appointments.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token, statusFilter, fromDate, toDate, page]
  );

  const loadMyQueue = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingQueue(true);
      try {
        const res = await listQueue(
          token,
          { limit: 50 },
          { signal, clinicianIdScope: user?.clinicianId }
        );
        if (signal?.aborted) return;
        setQueue(res.data);
        if (res.source === 'mock') setUsingMockFallback(true);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load your consultation queue.'
        );
      } finally {
        if (!signal?.aborted) setLoadingQueue(false);
      }
    },
    [token, user?.clinicianId]
  );

  const refreshAll = useCallback(
    async (signal?: AbortSignal) => {
      setUsingMockFallback(false);
      setError(null);
      await Promise.all([loadSchedule(signal), loadMyQueue(signal)]);
    },
    [loadSchedule, loadMyQueue]
  );

  useEffect(() => {
    const controller = new AbortController();
    void refreshAll(controller.signal);
    return () => controller.abort();
  }, [refreshAll]);

  const metrics = useMemo(
    () => computeClinicianMetrics(appointments, queue),
    [appointments, queue]
  );

  const visibleAppointments = useMemo(
    () => filterStaffAppointmentsBySearch(appointments, searchInput),
    [appointments, searchInput]
  );

  const nextWaitingEntry = useMemo(
    () => queue.find((q) => q.status === 'waiting') ?? null,
    [queue]
  );

  async function handleQueueTransition(entry: QueueEntry, nextStatus: QueueStatus) {
    try {
      const res = await updateQueueStatus(token, entry.id, nextStatus, {
        staffUserId: user?.id,
      });
      pushToast({
        tone: 'success',
        title: `Ticket ${res.data.ticketNumber} updated`,
        description: `Status updated to ${nextStatus.replace('_', ' ')}.`,
      });
      await refreshAll();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update consultation queue.';
      pushToast({ tone: 'error', title: 'Queue update failed', description: msg });
    }
  }

  async function handleCallNextPatient() {
    if (!nextWaitingEntry) return;
    setCallingNext(true);
    try {
      await handleQueueTransition(nextWaitingEntry, 'called');
    } finally {
      setCallingNext(false);
    }
  }

  const sidebarItems: SidebarItem[] = [
    {
      id: 'overview',
      label: 'Overview',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: 'schedule',
      label: 'Appointments',
      badge: appointmentsMeta?.total ?? appointments.length,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      ),
    },
    {
      id: 'queue',
      label: 'My Queue',
      badge: metrics.waitingPatients + metrics.inConsultation,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
      ),
    },
    {
      id: 'profile',
      label: 'Profile & Settings',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20a8 8 0 0 1 16 0" />
        </svg>
      ),
    },
  ];

  return (
    <DashboardShell
      role="clinician"
      portalTitle="Clinician Workspace"
      portalSubtitle="Assigned schedule, queue & visit notes"
      items={sidebarItems}
      activeId={activeView}
      onSelectItem={(id) => setActiveView(id as ClinicianView)}
      notificationCount={metrics.waitingPatients}
      headerAction={
        nextWaitingEntry ? (
          <Button
            size="sm"
            variant="teal"
            isLoading={callingNext}
            onClick={() => void handleCallNextPatient()}
          >
            Call Next
          </Button>
        ) : undefined
      }
    >
      {usingMockFallback && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            Unfinished queue routes are using contract-aligned mock fallback
            because <code>NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=true</code>.
          </p>
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Could not load clinician workspace"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refreshAll()}
            >
              Retry
            </Button>
          }
        >
          <p>{error}</p>
        </Alert>
      )}

      {activeView === 'overview' && (
        <div className="space-y-6">
          <section className="rounded-[20px] border border-[#cdeaf5] bg-gradient-to-r from-[#ddf6fc]/80 via-white to-[#e6f9f6]/60 p-6 shadow-xs sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0e7fa3]">
                  Clinician Consultation Portal
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17324d] sm:text-3xl">
                  Good day, {user?.fullName ?? 'Clinician'}
                </h1>
                <p className="mt-1 text-sm text-[#526476]">
                  Review your assigned visits, progress patients through
                  consultations, and record operational notes.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => setActiveView('schedule')}
                >
                  View Schedule
                </Button>
                <Button
                  variant="teal"
                  disabled={!nextWaitingEntry}
                  isLoading={callingNext}
                  onClick={() => void handleCallNextPatient()}
                >
                  {nextWaitingEntry
                    ? `Call Next (${nextWaitingEntry.ticketNumber})`
                    : 'No Waiting Patients'}
                </Button>
              </div>
            </div>
          </section>

          {loading ? (
            <StatCardSkeletonGrid count={4} />
          ) : (
            <section
              aria-label="Clinician overview metrics"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <StatCard
                label="Today's Visits"
                value={metrics.todaysAppointments}
                subtitle="Assigned for today"
                tone="sky"
                icon={<span className="text-base font-bold">T</span>}
              />
              <StatCard
                label="Waiting"
                value={metrics.waitingPatients}
                subtitle="Ready in queue"
                tone="amber"
                icon={<span className="text-base font-bold">W</span>}
              />
              <StatCard
                label="In Consultation"
                value={metrics.inConsultation}
                subtitle="Active visits"
                tone="teal"
                icon={<span className="text-base font-bold">●</span>}
              />
              <StatCard
                label="Completed"
                value={metrics.completedAppointments}
                subtitle="Finished visits"
                tone="green"
                icon={<span className="text-base font-bold">✓</span>}
              />
            </section>
          )}

          <Card>
            <Carousel
              title="Assigned Appointments Carousel"
              items={appointments.slice(0, 8)}
              getKey={(item) => item.id}
              emptyState={
                <EmptyState
                  title="No assigned appointments"
                  description="Your assigned patient appointments will appear here."
                />
              }
              renderItem={(appt) => (
                <div className="card-interactive flex h-full flex-col justify-between rounded-[18px] border border-[#dce8f0] bg-[#f8fcfd] p-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[#17324d]">
                        {appt.patient?.fullName ??
                          `Patient #${appt.patientId.slice(-6)}`}
                      </p>
                      <AppointmentStatusBadge status={appt.status} />
                    </div>
                    <p className="text-xs text-[#526476]">
                      {formatDateLong(appt.startAt)} &middot;{' '}
                      {formatTimeRange(appt.startAt, appt.endAt)}
                    </p>
                    {appt.reasonForVisit && (
                      <p className="line-clamp-2 text-xs text-[#718497]">
                        {appt.reasonForVisit}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex justify-end border-t border-[#e3eef5] pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDetailTarget(appt)}
                    >
                      Details &amp; Notes
                    </Button>
                  </div>
                </div>
              )}
            />
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>My Active Queue</CardTitle>
                <CardDescription>
                  Call the next patient, start consultations, or mark visits
                  complete.
                </CardDescription>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveView('queue')}
              >
                Full Queue View
              </Button>
            </CardHeader>
            <QueueBoard
              entries={queue}
              loading={loadingQueue}
              showClinicianColumn={false}
              onTransition={handleQueueTransition}
            />
          </Card>
        </div>
      )}

      {activeView === 'schedule' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h1 className="text-2xl font-bold text-[#17324d]">
                Assigned Appointments
              </h1>
              <CardDescription>
                View scheduled visits and manage <code>clinician_only</code> or{' '}
                <code>staff_internal</code> operational notes.
              </CardDescription>
            </CardHeader>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                label="Search schedule"
                type="search"
                placeholder="Patient name, reason, or ID"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Select
                label="Status"
                placeholder="All statuses"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as AppointmentStatus | '');
                  setPage(1);
                }}
                options={[
                  { value: 'booked', label: 'Booked' },
                  { value: 'checked_in', label: 'Checked In' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                  { value: 'rescheduled', label: 'Rescheduled' },
                ]}
              />
              <Input
                label="From date"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
              />
              <Input
                label="To date"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </Card>

          {loading ? (
            <CardListSkeleton rows={4} />
          ) : visibleAppointments.length === 0 ? (
            <EmptyState
              title="No assigned appointments found"
              description="Adjust your status or date filters to view other visits."
            />
          ) : (
            <div className="space-y-3">
              {visibleAppointments.map((appt) => (
                <Card key={appt.id} interactive>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-[#17324d]">
                          {appt.patient?.fullName ??
                            `Patient #${appt.patientId.slice(-6)}`}
                        </h2>
                        <AppointmentStatusBadge status={appt.status} />
                      </div>
                      <p className="text-xs text-[#526476]">
                        {formatDateLong(appt.startAt)} &middot;{' '}
                        {formatTimeRange(appt.startAt, appt.endAt)}
                      </p>
                      {appt.reasonForVisit && (
                        <p className="text-xs text-[#718497]">
                          Reason: {appt.reasonForVisit}
                        </p>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setDetailTarget(appt)}
                    >
                      Open Details &amp; Notes
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {appointmentsMeta && appointmentsMeta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-[#526476]">
                Page {appointmentsMeta.page} of {appointmentsMeta.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= appointmentsMeta.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {activeView === 'queue' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#17324d]">
                  My Consultation Queue
                </h1>
                <CardDescription>
                  Call patients, begin consultations, and mark visits completed.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void loadMyQueue()}
                >
                  Refresh
                </Button>
                {nextWaitingEntry && (
                  <Button
                    variant="teal"
                    size="sm"
                    isLoading={callingNext}
                    onClick={() => void handleCallNextPatient()}
                  >
                    Call Next ({nextWaitingEntry.ticketNumber})
                  </Button>
                )}
              </div>
            </CardHeader>
          </Card>

          <QueueBoard
            entries={queue}
            loading={loadingQueue}
            showClinicianColumn={false}
            onTransition={handleQueueTransition}
          />
        </div>
      )}

      {activeView === 'profile' && (
        <Card>
          <CardHeader>
            <h1 className="text-2xl font-bold text-[#17324d]">
              Clinician Profile &amp; Account
            </h1>
            <CardDescription>
              Authenticated session details derived from your verified JWT.
            </CardDescription>
          </CardHeader>
          <dl className="grid grid-cols-1 gap-4 rounded-2xl bg-[#f8fcfd] p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase text-[#718497]">
                Full Name
              </dt>
              <dd className="mt-1 font-semibold text-[#17324d]">
                {user?.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[#718497]">
                Email Address
              </dt>
              <dd className="mt-1 font-semibold text-[#17324d]">
                {user?.email}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[#718497]">
                Role
              </dt>
              <dd className="mt-1">
                <Badge tone="teal">{user?.role}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase text-[#718497]">
                Note Access Scope
              </dt>
              <dd className="mt-1 text-[#526476]">
                Assigned visits only (<code>clinician_only</code> &amp;{' '}
                <code>staff_internal</code>)
              </dd>
            </div>
          </dl>
        </Card>
      )}

      <AppointmentDetailsModal
        appointment={detailTarget}
        role="clinician"
        onClose={() => setDetailTarget(null)}
      />
    </DashboardShell>
  );
}

export default function ClinicianPage() {
  return (
    <ProtectedRoute allowedRoles={['clinician']}>
      <Suspense fallback={<StatCardSkeletonGrid count={4} />}>
        <ClinicianDashboardContent />
      </Suspense>
    </ProtectedRoute>
  );
}
