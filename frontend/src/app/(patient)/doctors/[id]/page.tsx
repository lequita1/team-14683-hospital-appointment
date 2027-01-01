'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { SlotPicker } from '@/components/patient/SlotPicker';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { LoadingState } from '@/components/ui/LoadingState';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import {
  getClinicianById,
  listClinicianSlots,
} from '@/services/clinician.service';
import type { Clinician, Slot } from '@/types/api';

export default function DoctorDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { isDemoSession } = useAuth();
  const clinicianId = params?.id ?? '';

  const [clinician, setClinician] = useState<Clinician | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [source, setSource] = useState<'api' | 'mock'>('api');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDoctorDetails = useCallback(
    async (signal?: AbortSignal) => {
      if (!clinicianId) return;
      setLoading(true);
      setError(null);
      try {
        const [clinicianRes, slotsRes] = await Promise.all([
          getClinicianById(clinicianId, { useMockOnly: isDemoSession, signal }),
          listClinicianSlots(
            clinicianId,
            { status: 'available' },
            { useMockOnly: isDemoSession, signal }
          ),
        ]);

        if (signal?.aborted) return;
        setClinician(clinicianRes.data);
        setSlots(slotsRes.data);
        setSource(clinicianRes.source);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError('Unable to load clinician details right now.');
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [clinicianId, isDemoSession]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDoctorDetails(controller.signal);
    return () => controller.abort();
  }, [loadDoctorDetails]);

  if (loading) {
    return <LoadingState label="Loading clinician profile and availability..." />;
  }

  if (error || !clinician) {
    return (
      <div className="space-y-4">
        <Link
          href="/doctors"
          className="inline-flex items-center text-sm font-semibold text-[#0f4c81] hover:underline"
        >
          &larr; Back to Doctor Directory
        </Link>
        <Alert
          tone="error"
          title="Clinician not available"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDoctorDetails()}
            >
              Retry
            </Button>
          }
        >
          <p>{error ?? 'We could not find this clinician record.'}</p>
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb">
        <Link
          href="/doctors"
          className="inline-flex items-center text-sm font-semibold text-[#0f4c81] hover:underline"
        >
          &larr; Back to Doctor Directory
        </Link>
      </nav>

      {source === 'mock' && (
        <Alert tone="info" title="Preview mode active (Contract Mock Data)">
          <p>
            Displaying fictional clinician profile and slot availability while
            backend directory/slot endpoints are unavailable.
          </p>
        </Alert>
      )}

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {clinician.fullName}
              </h1>
              <Badge tone={clinician.isActive ? 'success' : 'neutral'}>
                {clinician.isActive ? 'Accepting Bookings' : 'Inactive'}
              </Badge>
            </div>
            <p className="text-base font-medium text-[#0f4c81]">
              {clinician.specialty} &middot; {clinician.department}
            </p>
            {clinician.bio && (
              <p className="max-w-2xl pt-1 text-sm text-slate-700">
                {clinician.bio}
              </p>
            )}
          </div>

          <Link
            href={`/book?clinicianId=${encodeURIComponent(clinician.id)}`}
            className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#0f4c81] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
          >
            Book with {clinician.fullName}
          </Link>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-xl font-semibold text-slate-900">
          Available Appointment Slots
        </h2>
        <p className="mb-5 text-sm text-slate-600">
          Select an open date and time below to proceed directly to booking
          confirmation.
        </p>

        <SlotPicker
          slots={slots}
          selectedSlotId={selectedSlot?.id ?? ''}
          onSelectSlot={(slot) => setSelectedSlot(slot)}
          onClearSelection={() => setSelectedSlot(null)}
        />

        {selectedSlot && (
          <div className="mt-6 flex flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-900">
              <p className="font-semibold">Selected time slot</p>
              <p>{formatDateTime(selectedSlot.startAt)}</p>
            </div>
            <Button
              onClick={() =>
                router.push(
                  `/book?clinicianId=${encodeURIComponent(
                    clinician.id
                  )}&slotId=${encodeURIComponent(selectedSlot.id)}`
                )
              }
            >
              Continue to Booking
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
