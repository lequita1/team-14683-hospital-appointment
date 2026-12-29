'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AppointmentCard } from '@/components/patient/AppointmentCard';
import { CancelModal } from '@/components/patient/CancelModal';
import { RescheduleModal } from '@/components/patient/RescheduleModal';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { getNextTabIndex, partitionAppointments } from '@/lib/appointments';
import { listMyAppointments } from '@/services/appointment.service';
import { listClinicians } from '@/services/clinician.service';
import type { Appointment, Clinician } from '@/types/api';

type AppointmentTab = 'upcoming' | 'past';
const TAB_ORDER: AppointmentTab[] = ['upcoming', 'past'];

function AppointmentsPageContent() {
  const { user, token, isDemoSession } = useAuth();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [clinicianLookup, setClinicianLookup] = useState<Record<string, Clinician>>({});
  const [activeTab, setActiveTab] = useState<AppointmentTab>('upcoming');
  const [source, setSource] = useState<'api' | 'mock'>('api');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const tabRefs = useRef<Record<AppointmentTab, HTMLButtonElement | null>>({
    upcoming: null,
    past: null,
  });

  const loadAppointments = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [apptRes, clinicianRes] = await Promise.all([
          listMyAppointments(
            token,
            { limit: 50 },
            {
              useMockOnly: isDemoSession,
              patientId: user?.patientId,
              signal,
            }
          ),
          listClinicians(
            { limit: 50 },
            {
              useMockOnly: isDemoSession,
              signal,
            }
          ),
        ]);

        if (signal?.aborted) return;

        const lookup: Record<string, Clinician> = {};
        for (const clinician of clinicianRes.data) {
          lookup[clinician.id] = clinician;
        }

        setAppointments(apptRes.data);
        setClinicianLookup(lookup);
        setSource(apptRes.source);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Unable to load your appointments right now.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token, isDemoSession, user?.patientId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAppointments(controller.signal);
    return () => controller.abort();
  }, [loadAppointments]);

  const { upcoming: upcomingList, history: pastList } = useMemo(
    () => partitionAppointments(appointments),
    [appointments]
  );

  const displayedList = activeTab === 'upcoming' ? upcomingList : pastList;

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    tabId: AppointmentTab
  ) {
    const currentIndex = TAB_ORDER.indexOf(tabId);
    const nextIndex = getNextTabIndex(currentIndex, event.key, TAB_ORDER.length);
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  function handleAppointmentUpdated(updated: Appointment, actionLabel: string) {
    setAppointments((prev) => {
      const exists = prev.some((item) => item.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((item) => (item.id === updated.id ? updated : item));
    });
    setRescheduleTarget(null);
    setCancelTarget(null);
    setFeedback(actionLabel);
    void loadAppointments();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
            Appointment Management
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Appointments
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            View upcoming visits, review past history, reschedule to another open
            slot, or cancel a booking.
          </p>
        </div>

        <Link
          href="/book"
          className="inline-flex items-center justify-center rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
        >
          Book New Appointment
        </Link>
      </div>

      {source === 'mock' && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            Reschedule and cancellation actions update the in-memory contract
            mock store while backend appointment endpoints are unavailable.
          </p>
        </Alert>
      )}

      {feedback && (
        <Alert
          tone="success"
          title="Appointment updated"
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFeedback(null)}
            >
              Dismiss
            </Button>
          }
        >
          <p>{feedback}</p>
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Unable to load appointments"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAppointments()}
            >
              Retry
            </Button>
          }
        >
          <p>{error}</p>
        </Alert>
      )}

      <div
        role="tablist"
        aria-label="Appointment categories"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        <button
          ref={(el) => {
            tabRefs.current.upcoming = el;
          }}
          id="tab-upcoming"
          type="button"
          role="tab"
          tabIndex={activeTab === 'upcoming' ? 0 : -1}
          aria-selected={activeTab === 'upcoming'}
          aria-controls="appointments-panel"
          onClick={() => setActiveTab('upcoming')}
          onKeyDown={(e) => handleTabKeyDown(e, 'upcoming')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-blue-700 focus-visible:outline-offset-2 ${
            activeTab === 'upcoming'
              ? 'bg-[#0f4c81] text-white'
              : 'bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          Upcoming ({upcomingList.length})
        </button>
        <button
          ref={(el) => {
            tabRefs.current.past = el;
          }}
          id="tab-past"
          type="button"
          role="tab"
          tabIndex={activeTab === 'past' ? 0 : -1}
          aria-selected={activeTab === 'past'}
          aria-controls="appointments-panel"
          onClick={() => setActiveTab('past')}
          onKeyDown={(e) => handleTabKeyDown(e, 'past')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-blue-700 focus-visible:outline-offset-2 ${
            activeTab === 'past'
              ? 'bg-[#0f4c81] text-white'
              : 'bg-white text-slate-700 hover:bg-slate-100'
          }`}
        >
          Past &amp; Cancelled ({pastList.length})
        </button>
      </div>

      <div
        id="appointments-panel"
        role="tabpanel"
        aria-labelledby={activeTab === 'upcoming' ? 'tab-upcoming' : 'tab-past'}
      >
        {loading ? (
          <LoadingState label="Loading your appointments..." />
        ) : displayedList.length === 0 ? (
          <EmptyState
            title={
              activeTab === 'upcoming'
                ? 'No upcoming appointments'
                : 'No past or cancelled appointments'
            }
            description={
              activeTab === 'upcoming'
                ? 'Schedule a visit with an available clinician to see it here.'
                : 'Completed and cancelled appointments will appear in this tab.'
            }
            action={
              activeTab === 'upcoming' ? (
                <Link
                  href="/book"
                  className="rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
                >
                  Book Appointment
                </Link>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            {displayedList.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                clinicianLookup={clinicianLookup}
                onReschedule={(appt) => setRescheduleTarget(appt)}
                onCancel={(appt) => setCancelTarget(appt)}
              />
            ))}
          </div>
        )}
      </div>

      <RescheduleModal
        appointment={rescheduleTarget}
        clinician={
          rescheduleTarget
            ? clinicianLookup[rescheduleTarget.clinicianId]
            : undefined
        }
        onClose={() => setRescheduleTarget(null)}
        onSuccess={(updated) =>
          handleAppointmentUpdated(
            updated,
            'Your appointment has been rescheduled and the previous slot was released.'
          )
        }
      />

      <CancelModal
        appointment={cancelTarget}
        clinician={
          cancelTarget ? clinicianLookup[cancelTarget.clinicianId] : undefined
        }
        onClose={() => setCancelTarget(null)}
        onSuccess={(updated) =>
          handleAppointmentUpdated(
            updated,
            'Your appointment has been cancelled and the slot is now available again.'
          )
        }
      />
    </div>
  );
}

export default function AppointmentsPage() {
  return (
    <ProtectedRoute allowedRoles={['patient']}>
      <AppointmentsPageContent />
    </ProtectedRoute>
  );
}
