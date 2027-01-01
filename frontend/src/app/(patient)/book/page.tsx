'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { SlotPicker } from '@/components/patient/SlotPicker';
import { Alert } from '@/components/ui/Alert';
import { AppointmentStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/LoadingState';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateLong, formatTimeRange } from '@/lib/date';
import { validateReasonText } from '@/lib/validation';
import { bookAppointment } from '@/services/appointment.service';
import { listClinicianSlots, listClinicians } from '@/services/clinician.service';
import type { Appointment, Clinician, Slot } from '@/types/api';

function BookAppointmentContent() {
  const searchParams = useSearchParams();
  const initialClinicianId = searchParams.get('clinicianId') ?? '';
  const initialSlotId = searchParams.get('slotId') ?? '';

  const { user, token, isDemoSession } = useAuth();

  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [selectedClinicianId, setSelectedClinicianId] = useState(initialClinicianId);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState(initialSlotId);
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);

  const [loadingClinicians, setLoadingClinicians] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [source, setSource] = useState<'api' | 'mock'>('api');
  const [error, setError] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] = useState<Appointment | null>(null);
  const slotRequestSeqRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingClinicians(true);
    setError(null);

    void listClinicians({ limit: 50 }, { useMockOnly: isDemoSession, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setClinicians(res.data);
        setSource(res.source);

        if (res.data.length > 0) {
          setSelectedClinicianId((prev) => prev || res.data[0].id);
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load clinicians right now.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingClinicians(false);
      });

    return () => controller.abort();
  }, [isDemoSession]);

  const loadSlots = useCallback(
    async (clinicianId: string, signal?: AbortSignal) => {
      const requestSeq = ++slotRequestSeqRef.current;

      if (!clinicianId) {
        setSlots([]);
        setLoadingSlots(false);
        return;
      }
      setLoadingSlots(true);
      try {
        const res = await listClinicianSlots(
          clinicianId,
          { status: 'available' },
          { useMockOnly: isDemoSession, signal }
        );
        if (signal?.aborted || requestSeq !== slotRequestSeqRef.current) return;
        setSlots(res.data);
        setSource(res.source);
        setSelectedSlotId((prev) =>
          res.data.some((s) => s.id === prev && s.status === 'available') ? prev : ''
        );
      } catch (err) {
        if (signal?.aborted || requestSeq !== slotRequestSeqRef.current) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load available time slots.'
        );
      } finally {
        if (!signal?.aborted && requestSeq === slotRequestSeqRef.current) {
          setLoadingSlots(false);
        }
      }
    },
    [isDemoSession]
  );

  useEffect(() => {
    if (!selectedClinicianId) return;
    const controller = new AbortController();
    void loadSlots(selectedClinicianId, controller.signal);
    return () => controller.abort();
  }, [selectedClinicianId, loadSlots]);

  const selectedClinician = useMemo(
    () => clinicians.find((c) => c.id === selectedClinicianId) ?? null,
    [clinicians, selectedClinicianId]
  );

  const selectedSlot = useMemo(
    () => slots.find((s) => s.id === selectedSlotId) ?? null,
    [slots, selectedSlotId]
  );

  async function handleConfirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!selectedClinicianId) {
      setError('Please select a clinician before confirming your booking.');
      return;
    }

    if (!selectedSlotId) {
      setError('Please select an available date and time slot.');
      return;
    }

    const validationErr = validateReasonText(reasonForVisit, 300);
    setReasonError(validationErr);
    if (validationErr) return;

    setSubmitting(true);
    try {
      const res = await bookAppointment(
        token,
        {
          clinicianId: selectedClinicianId,
          slotId: selectedSlotId,
          reasonForVisit: reasonForVisit.trim() || undefined,
        },
        {
          useMockOnly: isDemoSession,
          userId: user?.id,
          patientId: user?.patientId,
        }
      );
      setConfirmedAppointment(res.data);
      setSource(res.source);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.code === 'SLOT_ALREADY_BOOKED' || err.status === 409) {
          setSelectedSlotId('');
          void loadSlots(selectedClinicianId);
        }
      } else {
        setError('Booking failed due to an unexpected error. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingClinicians) {
    return <LoadingState label="Preparing appointment booking form..." />;
  }

  if (confirmedAppointment) {
    const clinicianLabel =
      confirmedAppointment.clinician?.fullName ??
      selectedClinician?.fullName ??
      'Assigned Clinician';
    const specialtyLabel =
      confirmedAppointment.clinician?.specialty ??
      selectedClinician?.specialty ??
      '';

    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Alert tone="success" title="Appointment Confirmed">
          <p>
            Your appointment slot has been reserved. You can review,
            reschedule, or cancel it anytime from My Appointments.
          </p>
        </Alert>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Booking Summary</CardTitle>
              <AppointmentStatusBadge status={confirmedAppointment.status} />
            </div>
            <CardDescription>
              Reference ID:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
                {confirmedAppointment.id}
              </code>
            </CardDescription>
          </CardHeader>

          <dl className="grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Clinician</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {clinicianLabel}
              </dd>
              {specialtyLabel && (
                <dd className="text-xs text-slate-600">{specialtyLabel}</dd>
              )}
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Date &amp; Time</dt>
              <dd className="mt-0.5 font-semibold text-slate-900">
                {formatDateLong(confirmedAppointment.startAt)}
              </dd>
              <dd className="text-xs text-slate-600">
                {formatTimeRange(
                  confirmedAppointment.startAt,
                  confirmedAppointment.endAt
                )}
              </dd>
            </div>
            {confirmedAppointment.reasonForVisit && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-slate-500">
                  Reason for visit
                </dt>
                <dd className="mt-0.5 text-slate-800">
                  {confirmedAppointment.reasonForVisit}
                </dd>
              </div>
            )}
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/appointments"
              className="rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
            >
              View My Appointments
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Back to Dashboard
            </Link>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmedAppointment(null);
                setSelectedSlotId('');
                setReasonForVisit('');
                if (selectedClinicianId) {
                  void loadSlots(selectedClinicianId);
                }
              }}
            >
              Book Another Visit
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
            Schedule Visit
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Book an Appointment
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Select a clinician, choose an available date and time slot, and
            confirm your booking.
          </p>
        </div>

        <Link
          href="/doctors"
          className="text-sm font-semibold text-[#0f4c81] hover:underline"
        >
          Browse Doctor Directory &rarr;
        </Link>
      </div>

      {source === 'mock' && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            Bookings are processed against the in-memory contract mock store
            until the backend booking endpoints are available.
          </p>
        </Alert>
      )}

      {error && (
        <Alert tone="error" title="Booking attention needed">
          <p>{error}</p>
        </Alert>
      )}

      <form
        onSubmit={(e) => void handleConfirmBooking(e)}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Clinician &amp; Time Slot</CardTitle>
              <CardDescription>
                Only currently open slots are shown to prevent double-booking.
              </CardDescription>
            </CardHeader>

            <div className="space-y-6">
              <Select
                label="Select clinician"
                value={selectedClinicianId}
                onChange={(e) => {
                  setSelectedClinicianId(e.target.value);
                  setSelectedSlotId('');
                  setError(null);
                }}
                options={clinicians.map((c) => ({
                  value: c.id,
                  label: `${c.fullName} — ${c.specialty} (${c.department})`,
                }))}
                required
              />

              <SlotPicker
                slots={slots}
                selectedSlotId={selectedSlotId}
                onSelectSlot={(slot) => {
                  setSelectedSlotId(slot.id);
                  setError(null);
                }}
                onClearSelection={() => setSelectedSlotId('')}
                loading={loadingSlots}
              />
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Step 2: Visit Details</CardTitle>
              <CardDescription>
                Provide a brief administrative reason for your visit (optional).
              </CardDescription>
            </CardHeader>

            <Textarea
              label="Reason for visit (optional)"
              placeholder="e.g., Routine annual check-in or scheduled follow-up"
              hint="Administrative scheduling note only (max 300 characters). Do not enter sensitive diagnostic details."
              value={reasonForVisit}
              onChange={(e) => {
                setReasonForVisit(e.target.value);
                if (reasonError) {
                  setReasonError(validateReasonText(e.target.value, 300));
                }
              }}
              error={reasonError}
              maxLength={320}
            />
          </Card>
        </div>

        <aside aria-label="Booking summary">
          <Card className="sticky top-6">
            <CardHeader>
              <CardTitle>Appointment Summary</CardTitle>
              <CardDescription>
                Review your selection before confirming.
              </CardDescription>
            </CardHeader>

            <dl className="space-y-3 border-t border-slate-200 pt-4 text-sm">
              <div>
                <dt className="text-xs font-medium text-slate-500">Clinician</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedClinician?.fullName ?? 'Not selected'}
                </dd>
                {selectedClinician && (
                  <dd className="text-xs text-slate-600">
                    {selectedClinician.specialty} &middot;{' '}
                    {selectedClinician.department}
                  </dd>
                )}
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Date</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedSlot
                    ? formatDateLong(selectedSlot.startAt)
                    : 'Choose a date'}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500">Time Slot</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {selectedSlot
                    ? formatTimeRange(selectedSlot.startAt, selectedSlot.endAt)
                    : 'Choose an open slot'}
                </dd>
              </div>
            </dl>

            <div className="mt-6 space-y-2.5 border-t border-slate-200 pt-4">
              <Button
                type="submit"
                className="w-full"
                isLoading={submitting}
                loadingText="Confirming booking..."
                disabled={!selectedClinicianId || !selectedSlotId}
              >
                Confirm Booking
              </Button>
              <p className="text-xs text-slate-500">
                Slots are claimed atomically on confirmation.
              </p>
            </div>
          </Card>
        </aside>
      </form>
    </div>
  );
}

export default function BookPage() {
  return (
    <ProtectedRoute allowedRoles={['patient']}>
      <Suspense fallback={<LoadingState label="Loading booking workspace..." />}>
        <BookAppointmentContent />
      </Suspense>
    </ProtectedRoute>
  );
}
