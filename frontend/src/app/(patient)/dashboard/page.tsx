'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { AppointmentCard } from '@/components/patient/AppointmentCard';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { isFutureIso } from '@/lib/date';
import { listMyAppointments } from '@/services/appointment.service';
import { listClinicians } from '@/services/clinician.service';
import type { Appointment, Clinician } from '@/types/api';

function PatientDashboardContent() {
  const { user, token, isDemoSession } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [clinicianLookup, setClinicianLookup] = useState<Record<string, Clinician>>({});
  const [source, setSource] = useState<'api' | 'mock'>('api');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const [apptRes, clinicianRes] = await Promise.all([
          listMyAppointments(
            token,
            { limit: 20 },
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
          setError('Unable to load your dashboard right now.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token, isDemoSession, user?.patientId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboardData(controller.signal);
    return () => controller.abort();
  }, [loadDashboardData]);

  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter(
          (appt) =>
            (appt.status === 'booked' || appt.status === 'checked_in') &&
            isFutureIso(appt.startAt)
        )
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [appointments]
  );

  const historyAppointments = useMemo(
    () =>
      appointments
        .filter(
          (appt) =>
            appt.status === 'completed' ||
            appt.status === 'cancelled' ||
            appt.status === 'no_show' ||
            !isFutureIso(appt.startAt)
        )
        .slice(0, 4),
    [appointments]
  );

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
              Patient Dashboard
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Welcome back, {user?.fullName ?? 'Patient'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review upcoming visits, browse clinicians, or book a new
              appointment slot.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/doctors"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Browse Doctors
            </Link>
            <Link
              href="/book"
              className="inline-flex items-center justify-center rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
            >
              Book Appointment
            </Link>
          </div>
        </div>
      </section>

      {source === 'mock' && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            Displaying contract-aligned fictional appointment data while the
            booking endpoints on the backend are unavailable or in Demo mode.
          </p>
        </Alert>
      )}

      {error && (
        <Alert
          tone="error"
          title="Could not load appointments"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDashboardData()}
            >
              Retry
            </Button>
          }
        >
          <p>{error}</p>
        </Alert>
      )}

      {loading ? (
        <LoadingState label="Loading your upcoming visits and history..." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="mb-0">
                <CardDescription>Upcoming Visits</CardDescription>
                <CardTitle className="text-3xl font-bold text-[#0f4c81]">
                  {upcomingAppointments.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="mb-0">
                <CardDescription>Past &amp; Closed Visits</CardDescription>
                <CardTitle className="text-3xl font-bold text-slate-900">
                  {historyAppointments.length}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="mb-0">
                <CardDescription>Quick Action</CardDescription>
                <div className="pt-1">
                  <Link
                    href="/appointments"
                    className="text-sm font-semibold text-[#0f4c81] hover:underline"
                  >
                    Manage, reschedule or cancel &rarr;
                  </Link>
                </div>
              </CardHeader>
            </Card>
          </div>

          <section aria-labelledby="upcoming-heading" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="upcoming-heading"
                className="text-xl font-semibold text-slate-900"
              >
                Upcoming Appointments
              </h2>
              <Link
                href="/appointments"
                className="text-sm font-semibold text-[#0f4c81] hover:underline"
              >
                View all
              </Link>
            </div>

            {upcomingAppointments.length === 0 ? (
              <EmptyState
                title="No upcoming appointments"
                description="You do not have any upcoming scheduled visits. Find an available doctor to book a slot."
                action={
                  <Link
                    href="/book"
                    className="rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
                  >
                    Book an Appointment
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {upcomingAppointments.slice(0, 3).map((appt) => (
                  <AppointmentCard
                    key={appt.id}
                    appointment={appt}
                    clinicianLookup={clinicianLookup}
                    compact
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="history-heading" className="space-y-4">
            <h2
              id="history-heading"
              className="text-xl font-semibold text-slate-900"
            >
              Recent Appointment History
            </h2>

            {historyAppointments.length === 0 ? (
              <EmptyState
                title="No appointment history yet"
                description="Completed or cancelled appointments will appear here."
              />
            ) : (
              <div className="space-y-3">
                {historyAppointments.map((appt) => (
                  <AppointmentCard
                    key={appt.id}
                    appointment={appt}
                    clinicianLookup={clinicianLookup}
                    compact
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedRoute allowedRoles={['patient']}>
      <PatientDashboardContent />
    </ProtectedRoute>
  );
}
