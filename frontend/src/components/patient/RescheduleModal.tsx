'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { SlotPicker } from '@/components/patient/SlotPicker';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { validateReasonText } from '@/lib/validation';
import { rescheduleAppointment } from '@/services/appointment.service';
import { listClinicianSlots } from '@/services/clinician.service';
import type { Appointment, Clinician, Slot } from '@/types/api';

export interface RescheduleModalProps {
  appointment: Appointment | null;
  clinician?: Clinician;
  onClose: () => void;
  onSuccess: (updated: Appointment) => void;
}

export function RescheduleModal({
  appointment,
  clinician,
  onClose,
  onSuccess,
}: RescheduleModalProps) {
  const { user, token, isDemoSession } = useAuth();

  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAvailableSlots = useCallback(
    async (clinicianId: string, signal?: AbortSignal) => {
      setLoadingSlots(true);
      setError(null);
      try {
        const res = await listClinicianSlots(
          clinicianId,
          { status: 'available' },
          { useMockOnly: isDemoSession, signal }
        );
        if (signal?.aborted) return;
        setSlots(res.data);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load open slots right now.'
        );
      } finally {
        if (!signal?.aborted) setLoadingSlots(false);
      }
    },
    [isDemoSession]
  );

  useEffect(() => {
    if (!appointment) return;
    setSelectedSlotId('');
    setReason('');
    setReasonError(undefined);
    setError(null);

    const controller = new AbortController();
    void loadAvailableSlots(appointment.clinicianId, controller.signal);
    return () => controller.abort();
  }, [appointment, loadAvailableSlots]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment) return;

    setError(null);
    if (!selectedSlotId) {
      setError('Please select a new date and time slot.');
      return;
    }

    const validationErr = validateReasonText(reason, 300);
    setReasonError(validationErr);
    if (validationErr) return;

    setSubmitting(true);
    try {
      const res = await rescheduleAppointment(
        token,
        appointment.id,
        {
          newSlotId: selectedSlotId,
          reason: reason.trim() || undefined,
        },
        {
          useMockOnly: isDemoSession,
          userId: user?.id,
        }
      );
      onSuccess(res.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
        if (err.code === 'SLOT_ALREADY_BOOKED' || err.status === 409) {
          setSelectedSlotId('');
          void loadAvailableSlots(appointment.clinicianId);
        }
      } else {
        setError('Unable to reschedule appointment right now.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const clinicianName =
    appointment?.clinician?.fullName ??
    clinician?.fullName ??
    'Assigned Clinician';

  return (
    <Modal
      isOpen={Boolean(appointment)}
      onClose={onClose}
      disableClose={submitting}
      title="Reschedule Appointment"
      description={
        appointment
          ? `Current visit with ${clinicianName} on ${formatDateTime(appointment.startAt)}`
          : undefined
      }
    >
      {appointment && (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {error && (
            <Alert tone="error" title="Could not reschedule">
              <p>{error}</p>
            </Alert>
          )}

          <SlotPicker
            slots={slots}
            selectedSlotId={selectedSlotId}
            onSelectSlot={(slot) => {
              setSelectedSlotId(slot.id);
              setError(null);
            }}
            onClearSelection={() => setSelectedSlotId('')}
            loading={loadingSlots}
            excludeSlotId={appointment.slotId}
          />

          <Textarea
            label="Reason for rescheduling (optional)"
            placeholder="e.g., Schedule conflict"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (reasonError) {
                setReasonError(validateReasonText(e.target.value, 300));
              }
            }}
            error={reasonError}
            maxLength={320}
          />

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <Button
              variant="outline"
              onClick={onClose}
              disabled={submitting}
            >
              Keep Current Time
            </Button>
            <Button
              type="submit"
              isLoading={submitting}
              loadingText="Rescheduling..."
              disabled={!selectedSlotId || loadingSlots}
            >
              Confirm New Time
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
