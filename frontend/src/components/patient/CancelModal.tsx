'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Textarea } from '@/components/ui/Textarea';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import { validateReasonText } from '@/lib/validation';
import { cancelAppointment } from '@/services/appointment.service';
import type { Appointment, Clinician } from '@/types/api';

export interface CancelModalProps {
  appointment: Appointment | null;
  clinician?: Clinician;
  onClose: () => void;
  onSuccess: (updated: Appointment) => void;
}

export function CancelModal({
  appointment,
  clinician,
  onClose,
  onSuccess,
}: CancelModalProps) {
  const { user, token, isDemoSession } = useAuth();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!appointment) return;
    setReason('');
    setReasonError(undefined);
    setError(null);
  }, [appointment]);

  async function handleConfirmCancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment) return;

    const validationErr = validateReasonText(reason, 300);
    setReasonError(validationErr);
    if (validationErr) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await cancelAppointment(
        token,
        appointment.id,
        { reason: reason.trim() || undefined },
        {
          useMockOnly: isDemoSession,
          userId: user?.id,
        }
      );
      onSuccess(res.data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to cancel appointment right now.');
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
      title="Cancel Appointment"
      description="Cancelling this appointment immediately releases the time slot for other patients."
    >
      {appointment && (
        <form onSubmit={(e) => void handleConfirmCancel(e)} className="space-y-4">
          {error && (
            <Alert tone="error" title="Cancellation failed">
              <p>{error}</p>
            </Alert>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
            <p className="font-semibold text-slate-900">{clinicianName}</p>
            <p className="mt-1">{formatDateTime(appointment.startAt)}</p>
          </div>

          <Textarea
            label="Reason for cancellation (optional)"
            placeholder="e.g., No longer needed"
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
              Keep Appointment
            </Button>
            <Button
              type="submit"
              variant="danger"
              isLoading={submitting}
              loadingText="Cancelling..."
            >
              Confirm Cancellation
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
