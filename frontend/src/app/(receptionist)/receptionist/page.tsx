'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { DashboardShell, type SidebarItem } from '@/components/layout/DashboardShell';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { CancelModal } from '@/components/patient/CancelModal';
import { AppointmentDetailsModal } from '@/components/staff/AppointmentDetailsModal';
import { QueueBoard } from '@/components/staff/QueueBoard';
import { ReceptionistBookModal } from '@/components/staff/ReceptionistBookModal';
import { ReminderModal } from '@/components/staff/ReminderModal';
import { Alert } from '@/components/ui/Alert';
import {
  AppointmentStatusBadge,
  Badge,
  ReminderStatusBadge,
} from '@/components/ui/Badge';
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
import { formatDateLong, formatDateTime, formatTimeRange } from '@/lib/date';
import {
  computeReceptionistMetrics,
  filterStaffAppointmentsBySearch,
} from '@/lib/staffStats';
import { listClinicians } from '@/services/clinician.service';
import {
  checkInAppointment,
  listAllAppointments,
  listQueue,
  searchPatients,
  updateQueueStatus,
} from '@/services/staff.service';
import type {
  ApiMeta,
  Appointment,
  AppointmentStatus,
  Clinician,
  PatientSummary,
  QueueEntry,
  QueueStatus,
} from '@/types/api';

type ReceptionistView =
  | 'overview'
  | 'appointments'
  | 'patients'
  | 'queue'
  | 'reminders'
  | 'profile';

const VALID_VIEWS = new Set<ReceptionistView>([
  'overview',
  'appointments',
  'patients',
  'queue',
  'reminders',
  'profile',
]);

function ReceptionistDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token } = useAuth();
  const { pushToast } = useToast();

  const rawView = searchParams.get('view') as ReceptionistView | null;
  const activeView: ReceptionistView =
    rawView && VALID_VIEWS.has(rawView) ? rawView : 'overview';

  function setActiveView(view: ReceptionistView) {
    const nextUrl =
      view === 'overview' ? '/receptionist' : `/receptionist?view=${view}`;
    router.replace(nextUrl, { scroll: false });
  }

  // Shared datasets
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [appointmentsMeta, setAppointmentsMeta] = useState<ApiMeta | undefined>(undefined);
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [queue, setQueue] = useState<QueueEntry[]>([]);

  const [loadingOverview, setLoadingOverview] = useState(true);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [loadingPatients, setLoadingPatients] = useState(false);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [usingMockFallback, setUsingMockFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Appointment filters & pagination
  const [searchInput, setSearchInput] = useState('');
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | ''>('');
  const [clinicianFilter, setClinicianFilter] = useState('');
  const [patientFilter, setPatientFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [apptPage, setApptPage] = useState(1);

  // Patient search
  const [patientSearchInput, setPatientSearchInput] = useState('');
  const [appliedPatientSearch, setAppliedPatientSearch] = useState('');
  const [patientPage, setPatientPage] = useState(1);
  const [patientMeta, setPatientMeta] = useState<ApiMeta | undefined>(undefined);

  // Modals & busy states
  const [detailTarget, setDetailTarget] = useState<Appointment | null>(null);
  const [reminderTarget, setReminderTarget] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [bookInitialPatientId, setBookInitialPatientId] = useState<string | undefined>(
    undefined
  );
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  const loadAppointments = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingAppointments(true);
      try {
        const res = await listAllAppointments(
          token,
          {
            status: statusFilter || undefined,
            clinicianId: clinicianFilter || undefined,
            patientId: patientFilter || undefined,
            from: fromDate || undefined,
            to: toDate || undefined,
            page: apptPage,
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
            : 'Unable to load clinic appointments.'
        );
      } finally {
        if (!signal?.aborted) setLoadingAppointments(false);
      }
    },
    [token, statusFilter, clinicianFilter, patientFilter, fromDate, toDate, apptPage]
  );

  const loadPatients = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingPatients(true);
      try {
        const res = await searchPatients(
          token,
          {
            search: appliedPatientSearch || undefined,
            page: patientPage,
            limit: 12,
          },
          { signal }
        );
        if (signal?.aborted) return;
        setPatients(res.data);
        setPatientMeta(res.meta);
        if (res.source === 'mock') setUsingMockFallback(true);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to search patients.'
        );
      } finally {
        if (!signal?.aborted) setLoadingPatients(false);
      }
    },
    [token, appliedPatientSearch, patientPage]
  );

  const loadQueueData = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingQueue(true);
      try {
        const res = await listQueue(token, { limit: 50 }, { signal });
        if (signal?.aborted) return;
        setQueue(res.data);
        if (res.source === 'mock') setUsingMockFallback(true);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load the clinic queue.'
        );
      } finally {
        if (!signal?.aborted) setLoadingQueue(false);
      }
    },
    [token]
  );

  const loadInitialWorkspace = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingOverview(true);
      setError(null);
      setUsingMockFallback(false);
      try {
        const [clinRes] = await Promise.all([
          listClinicians({ limit: 50 }, { signal }),
          loadAppointments(signal),
          loadPatients(signal),
          loadQueueData(signal),
        ]);
        if (signal?.aborted) return;
        setClinicians(clinRes.data);
        if (clinRes.source === 'mock') setUsingMockFallback(true);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to initialize receptionist workspace.'
        );
      } finally {
        if (!signal?.aborted) setLoadingOverview(false);
      }
    },
    [loadAppointments, loadPatients, loadQueueData]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadInitialWorkspace(controller.signal);
    return () => controller.abort();
  }, [loadInitialWorkspace]);

  const metrics = useMemo(
    () => computeReceptionistMetrics(appointments, queue),
    [appointments, queue]
  );

  const visibleAppointments = useMemo(
    () => filterStaffAppointmentsBySearch(appointments, searchInput),
    [appointments, searchInput]
  );

  async function handleCheckIn(appt: Appointment) {
    setCheckingInId(appt.id);
    try {
      const res = await checkInAppointment(token, appt.id, {
        staffUserId: user?.id,
      });
      pushToast({
        tone: 'success',
        title: 'Patient checked in',
        description: `Issued ticket ${res.data.ticketNumber}.`,
      });
      setDetailTarget(null);
      await Promise.all([loadAppointments(), loadQueueData()]);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Check-in failed.';
      pushToast({ tone: 'error', title: 'Check-in failed', description: msg });
    } finally {
      setCheckingInId(null);
    }
  }

  async function handleQueueTransition(entry: QueueEntry, nextStatus: QueueStatus) {
    try {
      const res = await updateQueueStatus(token, entry.id, nextStatus, {
        staffUserId: user?.id,
      });
      pushToast({
        tone: 'success',
        title: `Ticket ${res.data.ticketNumber} updated`,
        description: `Status changed to ${nextStatus.replace('_', ' ')}.`,
      });
      await Promise.all([loadQueueData(), loadAppointments()]);
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Queue update failed.';
      pushToast({ tone: 'error', title: 'Queue update failed', description: msg });
    }
  }

  function handlePatientSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPatientPage(1);
    setAppliedPatientSearch(patientSearchInput.trim());
  }

  function clearAppointmentFilters() {
    setSearchInput('');
    setStatusFilter('');
    setClinicianFilter('');
    setPatientFilter('');
    setFromDate('');
    setToDate('');
    setApptPage(1);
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
      id: 'appointments',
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
      id: 'patients',
      label: 'Patients',
      badge: patientMeta?.total ?? patients.length,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      id: 'queue',
      label: 'Queue Management',
      badge: metrics.waitingPatients,
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
        </svg>
      ),
    },
    {
      id: 'reminders',
      label: 'Reminders',
      icon: (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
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
      role="receptionist"
      portalTitle="Reception Desk"
      portalSubtitle="Front-desk scheduling, check-in & reminders"
      items={sidebarItems}
      activeId={activeView}
      onSelectItem={(id) => setActiveView(id as ReceptionistView)}
      notificationCount={metrics.waitingPatients}
      headerAction={
        <Button
          size="sm"
          onClick={() => {
            setBookInitialPatientId(undefined);
            setBookModalOpen(true);
          }}
        >
          + Book
        </Button>
      }
    >
      {usingMockFallback && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            One or more unfinished Core 04 / staff-read routes are using
            contract-aligned mock fallback because{' '}
            <code>NEXT_PUBLIC_ENABLE_MOCK_FALLBACK=true</code>.
          </p>
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Could not load receptionist data"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadInitialWorkspace()}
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
                  Front-Desk Operations
                </p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#17324d] sm:text-3xl">
                  Welcome back, {user?.fullName ?? 'Receptionist'}
                </h1>
                <p className="mt-1 text-sm text-[#526476]">
                  Monitor incoming arrivals, manage live check-in queues, and
                  coordinate sandbox appointment reminders.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => setActiveView('queue')}
                >
                  Open Live Queue
                </Button>
                <Button
                  onClick={() => {
                    setBookInitialPatientId(undefined);
                    setBookModalOpen(true);
                  }}
                >
                  Book for Patient
                </Button>
              </div>
            </div>
          </section>

          {loadingOverview ? (
            <StatCardSkeletonGrid count={5} />
          ) : (
            <section
              aria-label="Receptionist overview metrics"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5"
            >
              <StatCard
                label="Total Visits"
                value={appointmentsMeta?.total ?? metrics.totalAppointments}
                subtitle="Across loaded records"
                tone="navy"
                icon={<span className="text-base font-bold">#</span>}
              />
              <StatCard
                label="Today"
                value={metrics.todaysAppointments}
                subtitle="Scheduled for today"
                tone="sky"
                icon={<span className="text-base font-bold">T</span>}
              />
              <StatCard
                label="Waiting"
                value={metrics.waitingPatients}
                subtitle="Waiting or called"
                tone="amber"
                icon={<span className="text-base font-bold">Q</span>}
              />
              <StatCard
                label="Completed"
                value={metrics.completedAppointments}
                subtitle="Finished consultations"
                tone="green"
                icon={<span className="text-base font-bold">✓</span>}
              />
              <StatCard
                label="Upcoming"
                value={metrics.upcomingAppointments}
                subtitle="Booked & checked in"
                tone="teal"
                icon={<span className="text-base font-bold">→</span>}
              />
            </section>
          )}

          <Card>
            <Carousel
              title="Active & Upcoming Visits Carousel"
              items={appointments.slice(0, 8)}
              getKey={(item) => item.id}
              emptyState={
                <EmptyState
                  title="No appointments loaded"
                  description="Appointments will appear here once scheduled or fetched from the clinic API."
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
                    <p className="text-xs font-medium text-[#0e7fa3]">
                      {appt.clinician?.fullName ??
                        `Clinician #${appt.clinicianId.slice(-6)}`}
                    </p>
                    <p className="text-xs text-[#526476]">
                      {formatDateLong(appt.startAt)} &middot;{' '}
                      {formatTimeRange(appt.startAt, appt.endAt)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#e3eef5] pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDetailTarget(appt)}
                    >
                      Details
                    </Button>
                    {appt.status === 'booked' && (
                      <Button
                        size="sm"
                        isLoading={checkingInId === appt.id}
                        onClick={() => void handleCheckIn(appt)}
                      >
                        Check In
                      </Button>
                    )}
                  </div>
                </div>
              )}
            />
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Live Queue Snapshot</CardTitle>
                <CardDescription>
                  Advance arriving patients from Waiting through Completion.
                </CardDescription>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setActiveView('queue')}
              >
                Full Queue Board
              </Button>
            </CardHeader>
            <QueueBoard
              entries={queue.slice(0, 4)}
              loading={loadingQueue}
              onTransition={handleQueueTransition}
            />
          </Card>
        </div>
      )}

      {activeView === 'appointments' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-bold text-[#17324d]">
                  Clinic Appointments
                </h1>
                <CardDescription>
                  Search, filter, check in, cancel, or inspect operational notes
                  and reminders.
                </CardDescription>
              </div>
              <Button
                onClick={() => {
                  setBookInitialPatientId(undefined);
                  setBookModalOpen(true);
                }}
              >
                Book Appointment
              </Button>
            </CardHeader>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Input
                label="Quick search"
                type="search"
                placeholder="Patient, clinician, reason, or ID"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              <Select
                label="Status"
                placeholder="All statuses"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as AppointmentStatus | '');
                  setApptPage(1);
                }}
                options={[
                  { value: 'booked', label: 'Booked' },
                  { value: 'checked_in', label: 'Checked In' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'cancelled', label: 'Cancelled' },
                  { value: 'rescheduled', label: 'Rescheduled' },
                  { value: 'no_show', label: 'No Show' },
                ]}
              />
              <Select
                label="Clinician"
                placeholder="All clinicians"
                value={clinicianFilter}
                onChange={(e) => {
                  setClinicianFilter(e.target.value);
                  setApptPage(1);
                }}
                options={clinicians.map((c) => ({
                  value: c.id,
                  label: `${c.fullName} (${c.specialty})`,
                }))}
              />
              <Select
                label="Patient"
                placeholder="All patients"
                value={patientFilter}
                onChange={(e) => {
                  setPatientFilter(e.target.value);
                  setApptPage(1);
                }}
                options={patients.map((p) => ({
                  value: p.id,
                  label: `${p.fullName} (${p.email})`,
                }))}
              />
              <Input
                label="From date"
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setApptPage(1);
                }}
              />
              <Input
                label="To date"
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setApptPage(1);
                }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#526476]">
                Showing {visibleAppointments.length} matching appointments
                {appointmentsMeta ? ` (Total: ${appointmentsMeta.total})` : ''}
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAppointmentFilters}
              >
                Reset Filters
              </Button>
            </div>
          </Card>

          {loadingAppointments ? (
            <CardListSkeleton rows={4} />
          ) : visibleAppointments.length === 0 ? (
            <EmptyState
              title="No matching appointments"
              description="Adjust your filters or book a new appointment for a patient."
              action={
                <Button variant="outline" onClick={clearAppointmentFilters}>
                  Clear Filters
                </Button>
              }
            />
          ) : (
            <Card className="overflow-hidden p-0">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="border-b border-[#e8f1f6] bg-[#f8fcfd] text-xs font-semibold uppercase tracking-wider text-[#526476]">
                    <tr>
                      <th className="px-5 py-3.5">Patient</th>
                      <th className="px-5 py-3.5">Clinician</th>
                      <th className="px-5 py-3.5">Schedule</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Reminder</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#eef4f8]">
                    {visibleAppointments.map((appt) => (
                      <tr
                        key={appt.id}
                        className="transition-colors hover:bg-[#f8fcfd]"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#17324d]">
                            {appt.patient?.fullName ??
                              `Patient #${appt.patientId.slice(-6)}`}
                          </p>
                          {appt.patient?.email && (
                            <p className="text-xs text-[#718497]">
                              {appt.patient.email}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-[#17324d]">
                            {appt.clinician?.fullName ??
                              `Clinician #${appt.clinicianId.slice(-6)}`}
                          </p>
                          {appt.clinician?.specialty && (
                            <p className="text-xs text-[#718497]">
                              {appt.clinician.specialty}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-medium text-[#17324d]">
                            {formatDateLong(appt.startAt)}
                          </p>
                          <p className="text-xs text-[#718497]">
                            {formatTimeRange(appt.startAt, appt.endAt)}
                          </p>
                        </td>
                        <td className="px-5 py-4">
                          <AppointmentStatusBadge status={appt.status} />
                        </td>
                        <td className="px-5 py-4">
                          {appt.reminder ? (
                            <ReminderStatusBadge status={appt.reminder.status} />
                          ) : (
                            <span className="text-xs text-[#718497]">None</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {appt.status === 'booked' && (
                              <Button
                                size="sm"
                                isLoading={checkingInId === appt.id}
                                onClick={() => void handleCheckIn(appt)}
                              >
                                Check In
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDetailTarget(appt)}
                            >
                              Details
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setReminderTarget(appt)}
                            >
                              Reminders
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {appointmentsMeta && appointmentsMeta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={apptPage <= 1 || loadingAppointments}
                onClick={() => setApptPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-[#526476]">
                Page {appointmentsMeta.page} of {appointmentsMeta.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  apptPage >= appointmentsMeta.totalPages || loadingAppointments
                }
                onClick={() => setApptPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      )}

      {activeView === 'patients' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h1 className="text-2xl font-bold text-[#17324d]">
                Patient Directory
              </h1>
              <CardDescription>
                Search fictional patient profiles for appointment coordination
                and front-desk booking.
              </CardDescription>
            </CardHeader>

            <form
              onSubmit={handlePatientSearchSubmit}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <Input
                  label="Search patients"
                  type="search"
                  placeholder="Search by full name, email, or fictional phone"
                  value={patientSearchInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPatientSearchInput(val);
                    if (val.trim() === '' && appliedPatientSearch !== '') {
                      setAppliedPatientSearch('');
                      setPatientPage(1);
                    }
                  }}
                />
              </div>
              <Button type="submit">Search Patients</Button>
            </form>
          </Card>

          {loadingPatients ? (
            <CardListSkeleton rows={4} />
          ) : patients.length === 0 ? (
            <EmptyState
              title="No matching patients"
              description="Try searching with a different patient name or email."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {patients.map((patient) => {
                const patientAppts = appointments.filter(
                  (a) => a.patientId === patient.id
                );
                return (
                  <Card key={patient.id} interactive>
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="space-y-1">
                        <h2 className="text-lg font-semibold text-[#17324d]">
                          {patient.fullName}
                        </h2>
                        <p className="text-sm text-[#526476]">{patient.email}</p>
                        {patient.phone && (
                          <p className="text-xs text-[#718497]">
                            Phone: {patient.phone}
                          </p>
                        )}
                      </div>
                      <Badge tone="info">
                        {patientAppts.length}{' '}
                        {patientAppts.length === 1 ? 'visit' : 'visits'}
                      </Badge>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-[#e8f1f6] pt-3">
                      <Button
                        size="sm"
                        onClick={() => {
                          setBookInitialPatientId(patient.id);
                          setBookModalOpen(true);
                        }}
                      >
                        Book Visit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPatientFilter(patient.id);
                          setApptPage(1);
                          setActiveView('appointments');
                        }}
                      >
                        Filter Appointments
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {patientMeta && patientMeta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={patientPage <= 1 || loadingPatients}
                onClick={() => setPatientPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-sm text-[#526476]">
                Page {patientMeta.page} of {patientMeta.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  patientPage >= patientMeta.totalPages || loadingPatients
                }
                onClick={() => setPatientPage((p) => p + 1)}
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
                  Live Clinic Queue
                </h1>
                <CardDescription>
                  Track checked-in patients across all clinicians and advance
                  visit statuses.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadQueueData()}
              >
                Refresh Queue
              </Button>
            </CardHeader>
          </Card>

          <QueueBoard
            entries={queue}
            loading={loadingQueue}
            onTransition={handleQueueTransition}
          />
        </div>
      )}

      {activeView === 'reminders' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h1 className="text-2xl font-bold text-[#17324d]">
                Sandbox Reminder Operations
              </h1>
              <CardDescription>
                Schedule, send immediately, edit, retry, or cancel sandbox
                appointment reminders (<code>REMINDER_PROVIDER_MODE=sandbox</code>).
              </CardDescription>
            </CardHeader>
          </Card>

          {loadingAppointments ? (
            <CardListSkeleton rows={4} />
          ) : appointments.length === 0 ? (
            <EmptyState
              title="No appointments available"
              description="Scheduled appointments will appear here for reminder coordination."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {appointments.map((appt) => (
                <Card key={appt.id} interactive>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-[#17324d]">
                        {appt.patient?.fullName ??
                          `Patient #${appt.patientId.slice(-6)}`}
                      </h2>
                      <p className="text-xs text-[#526476]">
                        {appt.clinician?.fullName ?? 'Clinician'} &middot;{' '}
                        {formatDateTime(appt.startAt)}
                      </p>
                    </div>
                    {appt.reminder ? (
                      <ReminderStatusBadge status={appt.reminder.status} />
                    ) : (
                      <Badge tone="neutral">No Reminder</Badge>
                    )}
                  </div>

                  {appt.reminder && (
                    <p className="mt-3 rounded-xl bg-[#f8fcfd] px-3 py-2 text-xs text-[#526476]">
                      Latest: <strong className="uppercase">{appt.reminder.channel}</strong>{' '}
                      scheduled for {formatDateTime(appt.reminder.scheduledFor)}
                    </p>
                  )}

                  <div className="mt-4 flex justify-end border-t border-[#e8f1f6] pt-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setReminderTarget(appt)}
                    >
                      Manage Reminders
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeView === 'profile' && (
        <Card>
          <CardHeader>
            <h1 className="text-2xl font-bold text-[#17324d]">
              Receptionist Profile &amp; Account
            </h1>
            <CardDescription>
              Authenticated session details derived from the verified JWT.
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
                <code>staff_internal</code> only (<code>clinician_only</code>{' '}
                restricted)
              </dd>
            </div>
          </dl>
        </Card>
      )}

      <AppointmentDetailsModal
        appointment={detailTarget}
        role="receptionist"
        onClose={() => setDetailTarget(null)}
        onCheckIn={(appt) => void handleCheckIn(appt)}
        onOpenReminders={(appt) => {
          setDetailTarget(null);
          setReminderTarget(appt);
        }}
        onCancel={(appt) => {
          setDetailTarget(null);
          setCancelTarget(appt);
        }}
      />

      <ReminderModal
        appointment={reminderTarget}
        onClose={() => setReminderTarget(null)}
        onUpdated={() => void loadAppointments()}
      />

      <CancelModal
        appointment={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={() => {
          setCancelTarget(null);
          pushToast({
            tone: 'success',
            title: 'Appointment cancelled',
            description: 'Slot released back to available.',
          });
          void Promise.all([loadAppointments(), loadQueueData()]);
        }}
      />

      <ReceptionistBookModal
        isOpen={bookModalOpen}
        patients={patients}
        clinicians={clinicians}
        initialPatientId={bookInitialPatientId}
        onClose={() => setBookModalOpen(false)}
        onBooked={() => void loadAppointments()}
      />
    </DashboardShell>
  );
}

export default function ReceptionistPage() {
  return (
    <ProtectedRoute allowedRoles={['receptionist']}>
      <Suspense fallback={<StatCardSkeletonGrid count={5} />}>
        <ReceptionistDashboardContent />
      </Suspense>
    </ProtectedRoute>
  );
}
