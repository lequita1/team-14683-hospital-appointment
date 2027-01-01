'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import {
  createAppointmentNote,
  listAppointmentNotes,
} from '@/services/staff.service';
import type { AppointmentNote, NoteVisibility } from '@/types/api';

export interface NotesPanelProps {
  appointmentId: string;
  role: 'receptionist' | 'clinician';
}

export function NotesPanel({ appointmentId, role }: NotesPanelProps) {
  const { user, token } = useAuth();
  const { pushToast } = useToast();

  const [notes, setNotes] = useState<AppointmentNote[]>([]);
  const [visibility, setVisibility] = useState<NoteVisibility>(
    role === 'clinician' ? 'clinician_only' : 'staff_internal'
  );
  const [content, setContent] = useState('');
  const [contentError, setContentError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadNotes = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listAppointmentNotes(token, appointmentId, {
          signal,
          role,
        });
        if (signal?.aborted) return;
        const visibleNotes =
          role === 'receptionist'
            ? res.data.filter((n) => n.visibility === 'staff_internal')
            : res.data;
        setNotes(visibleNotes);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load appointment notes.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token, appointmentId, role]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadNotes(controller.signal);
    return () => controller.abort();
  }, [loadNotes]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) {
      setContentError('Note content is required.');
      return;
    }
    if (trimmed.length > 1000) {
      setContentError('Note content must not exceed 1000 characters.');
      return;
    }

    const effectiveVisibility: NoteVisibility =
      role === 'receptionist' ? 'staff_internal' : visibility;

    setSubmitting(true);
    setError(null);
    try {
      const res = await createAppointmentNote(
        token,
        appointmentId,
        {
          visibility: effectiveVisibility,
          content: trimmed,
        },
        { role, userId: user?.id }
      );
      setNotes((prev) => [...prev, res.data]);
      setContent('');
      setContentError(undefined);
      pushToast({
        tone: 'success',
        title: 'Note added',
        description: `Saved with ${effectiveVisibility.replace('_', ' ')} visibility.`,
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to add appointment note.';
      setError(message);
      pushToast({
        tone: 'error',
        title: 'Failed to save note',
        description: message,
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#17324d]">
          Operational Appointment Notes
        </h3>
        <Badge tone={role === 'receptionist' ? 'info' : 'teal'}>
          {role === 'receptionist'
            ? 'staff_internal only'
            : 'clinician_only & staff_internal'}
        </Badge>
      </div>

      {role === 'receptionist' && (
        <p className="rounded-xl bg-[#ddf6fc]/60 px-3 py-2 text-xs text-[#17324d]">
          Receptionists can only view and post <strong>staff_internal</strong>{' '}
          coordination notes. <strong>clinician_only</strong> notes remain
          restricted.
        </p>
      )}

      {error && (
        <Alert tone="error" title="Notes error">
          <p>{error}</p>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : notes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[#dce8f0] px-4 py-5 text-center text-xs text-[#718497]">
          No coordination notes recorded for this appointment yet.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {notes.map((note) => (
            <li
              key={note.id}
              className="rounded-2xl border border-[#e3eef5] bg-[#f8fcfd] p-3.5 text-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      note.visibility === 'clinician_only' ? 'teal' : 'info'
                    }
                  >
                    {note.visibility}
                  </Badge>
                  <span className="text-xs font-medium capitalize text-[#526476]">
                    {note.authorRole}
                  </span>
                </div>
                <span className="text-xs text-[#718497]">
                  {formatDateTime(note.createdAt)}
                </span>
              </div>
              <p className="mt-2 text-sm text-[#17324d]">{note.content}</p>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 border-t border-[#e8f1f6] pt-3">
        {role === 'clinician' && (
          <Select
            label="Note visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as NoteVisibility)}
            options={[
              {
                value: 'clinician_only',
                label: 'Clinician Only (private to assigned clinician)',
              },
              {
                value: 'staff_internal',
                label: 'Staff Internal (visible to reception & clinician)',
              },
            ]}
          />
        )}

        <Textarea
          label="Add operational note"
          placeholder="Add scheduling or arrival coordination note (no medical diagnosis)..."
          hint="Operational coordination only (1–1000 characters)."
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (contentError) setContentError(undefined);
          }}
          error={contentError}
          maxLength={1000}
        />

        <div className="flex justify-end">
          <Button
            type="submit"
            size="sm"
            isLoading={submitting}
            loadingText="Saving note..."
          >
            Add Note
          </Button>
        </div>
      </form>
    </div>
  );
}
