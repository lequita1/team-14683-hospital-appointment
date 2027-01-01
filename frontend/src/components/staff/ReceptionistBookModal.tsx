'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { SlotPicker } from '@/components/patient/SlotPicker';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { bookAppointment } from '@/services/appointment.service';
import { listClinicianSlots } from '@/services/clinician.service';
import type { Clinician, PatientSummary, Slot } from '@/types/api';

export interface ReceptionistBookModalProps {
  isOpen: boolean;
  patients: PatientSummary[];
  clinicians: Clinician[];
  initialPatientId?: string;
  onClose: () => void;
  onBooked: () => void;
}

export function ReceptionistBookModal({
  isOpen,
  patients,
  clinicians,
  initialPatientId,
  onClose,
  onBooked,
}: ReceptionistBookModalProps) {
  const { user, token } = useAuth();
  const { pushToast } = useToast();

  const [patientId, setPatientId] = useState(initialPatientId ?? '');
  const [clinicianId, setClinicianId] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [reason, setReason] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPatientId(initialPatientId || patients[0]?.id || '');
    setClinicianId((prev) => prev || clinicians[0]?.id || '');
    setSelectedSlotId('');
    setReason('');
    setError(null);
  }, [isOpen, initialPatientId, patients, clinicians]);

  const loadSlots = useCallback(async (docId: string, signal?: AbortSignal) => {
    if (!docId) {
      setSlots([]);
      return;
    }
    setLoadingSlots(true);
    try {
      const res = await listClinicianSlots(
        docId,
        { status: 'available' },
        { signal }
      );
      if (signal?.aborted) return;
      setSlots(res.data);
    } catch (err) {
      if (signal?.aborted) return;
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load open slots.'
      );
    } finally {
      if (!signal?.aborted) setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen || !clinicianId) return;
    const controller = new AbortController();
    void loadSlots(clinicianId, controller.signal);
    return () => controller.abort();
  }, [isOpen, clinicianId, loadSlots]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!patientId || !clinicianId || !selectedSlotId) {
      setError('Please select a patient, clinician, and open slot.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await bookAppointment(
        token,
        {
          patientId,
          clinicianId,
          slotId: selectedSlotId,
          reasonForVisit: reason.trim() || undefined,
        },
        { userId: user?.id }
      );
      pushToast({
        tone: 'success',
        title: 'Appointment booked',
        description: 'Visit scheduled on behalf of patient.',
      });
      onBooked();
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Booking failed.';
      setError(msg);
      if (err instanceof ApiClientError && err.status === 409) {
        setSelectedSlotId('');
        void loadSlots(clinicianId);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={submitting}
      size="lg"
      title="Book Appointment for Patient"
      description="Schedule an open clinician slot on behalf of a registered patient."
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <Alert tone="error" title="Unable to complete booking">
            <p>{error}</p>
          </Alert>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            label="Patient"
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            options={patients.map((p) => ({
              value: p.id,
              label: `${p.fullName} (${p.email})`,
            }))}
            required
          />
          <Select
            label="Clinician"
            value={clinicianId}
            onChange={(e) => {
              setClinicianId(e.target.value);
              setSelectedSlotId('');
            }}
            options={clinicians.map((c) => ({
              value: c.id,
              label: `${c.fullName} — ${c.specialty}`,
            }))}
            required
          />
        </div>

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

        <Textarea
          label="Reason for visit (optional)"
          placeholder="e.g., Routine outpatient check-in"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
          rows={2}
        />

        <div className="flex justify-end gap-3 border-t border-[#e8f1f6] pt-4">
          <Button variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={submitting}
            loadingText="Booking..."
            disabled={!patientId || !clinicianId || !selectedSlotId}
          >
            Confirm Patient Booking
          </Button>
        </div>
      </form>
    </Modal>
  );
}
