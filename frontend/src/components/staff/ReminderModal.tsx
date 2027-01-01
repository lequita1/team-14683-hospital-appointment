'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/Alert';
import { ReminderStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Skeleton } from '@/components/ui/Skeleton';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/hooks/useAuth';
import { ApiClientError } from '@/lib/api';
import { formatDateTime } from '@/lib/date';
import {
  createAppointmentReminder,
  listAppointmentReminders,
  updateReminder,
} from '@/services/staff.service';
import type {
  Appointment,
  ReminderAction,
  ReminderChannel,
  ReminderRecord,
} from '@/types/api';

export interface ReminderModalProps {
  appointment: Appointment | null;
  onClose: () => void;
  onUpdated?: () => void;
}

function defaultLocalDatetimeValue(): string {
  const date = new Date(Date.now() + 3_600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toLocalInputValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return defaultLocalDatetimeValue();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ReminderModal({
  appointment,
  onClose,
  onUpdated,
}: ReminderModalProps) {
  const { user, token } = useAuth();
  const { pushToast } = useToast();

  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create form state
  const [channel, setChannel] = useState<ReminderChannel>('in_app');
  const [scheduledLocal, setScheduledLocal] = useState(defaultLocalDatetimeValue());
  const [sendNow, setSendNow] = useState(false);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editChannel, setEditChannel] = useState<ReminderChannel>('in_app');
  const [editScheduledLocal, setEditScheduledLocal] = useState('');
  const [editNote, setEditNote] = useState('');
  const [busyReminderId, setBusyReminderId] = useState<string | null>(null);

  const loadReminders = useCallback(
    async (appointmentId: string, signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listAppointmentReminders(token, appointmentId, {
          signal,
        });
        if (signal?.aborted) return;
        setReminders(res.data);
      } catch (err) {
        if (signal?.aborted) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load reminders.'
        );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    if (!appointment) return;
    setChannel('in_app');
    setScheduledLocal(defaultLocalDatetimeValue());
    setSendNow(false);
    setNote('');
    setEditingId(null);
    const controller = new AbortController();
    void loadReminders(appointment.id, controller.signal);
    return () => controller.abort();
  }, [appointment, loadReminders]);

  async function handleCreateReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment) return;

    const parsedDate = new Date(scheduledLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid scheduled date and time.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await createAppointmentReminder(
        token,
        appointment.id,
        {
          channel,
          scheduledFor: parsedDate.toISOString(),
          sendNow,
          note: note.trim() || undefined,
        },
        { staffUserId: user?.id }
      );
      setReminders((prev) => [res.data, ...prev]);
      setNote('');
      setSendNow(false);
      pushToast({
        tone: 'success',
        title: sendNow ? 'Sandbox reminder sent' : 'Reminder scheduled',
        description: `Channel: ${res.data.channel.toUpperCase()}`,
      });
      onUpdated?.();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Failed to create reminder.';
      setError(msg);
      pushToast({ tone: 'error', title: 'Reminder failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReminderAction(
    reminderId: string,
    action: ReminderAction
  ) {
    setBusyReminderId(reminderId);
    setError(null);
    try {
      const res = await updateReminder(token, reminderId, { action });
      setReminders((prev) =>
        prev.map((item) => (item.id === reminderId ? res.data : item))
      );
      pushToast({
        tone: 'success',
        title:
          action === 'cancel'
            ? 'Reminder cancelled'
            : action === 'retry'
              ? 'Reminder retried in sandbox'
              : 'Reminder sent in sandbox',
      });
      onUpdated?.();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update reminder.';
      setError(msg);
      pushToast({ tone: 'error', title: 'Update failed', description: msg });
    } finally {
      setBusyReminderId(null);
    }
  }

  async function handleSaveEdit(reminderId: string) {
    const parsedDate = new Date(editScheduledLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid scheduled date and time.');
      return;
    }

    setBusyReminderId(reminderId);
    setError(null);
    try {
      const res = await updateReminder(token, reminderId, {
        channel: editChannel,
        scheduledFor: parsedDate.toISOString(),
        note: editNote,
      });
      setReminders((prev) =>
        prev.map((item) => (item.id === reminderId ? res.data : item))
      );
      setEditingId(null);
      pushToast({ tone: 'success', title: 'Reminder updated' });
      onUpdated?.();
    } catch (err) {
      const msg =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to save reminder changes.';
      setError(msg);
    } finally {
      setBusyReminderId(null);
    }
  }

  return (
    <Modal
      isOpen={Boolean(appointment)}
      onClose={onClose}
      disableClose={submitting}
      size="lg"
      title="Sandbox Appointment Reminders"
      description={
        appointment
          ? `Manage reminders for ${
              appointment.patient?.fullName ?? `Appointment #${appointment.id.slice(-6)}`
            } (${formatDateTime(appointment.startAt)})`
          : undefined
      }
    >
      {appointment && (
        <div className="space-y-6">
          {error && (
            <Alert tone="error" title="Reminder error">
              <p>{error}</p>
            </Alert>
          )}

          <form
            onSubmit={(e) => void handleCreateReminder(e)}
            className="space-y-4 rounded-2xl border border-[#dce8f0] bg-[#f8fcfd] p-4"
          >
            <h3 className="text-sm font-semibold text-[#17324d]">
              Schedule or Send Sandbox Reminder
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Delivery channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as ReminderChannel)}
                options={[
                  { value: 'in_app', label: 'In-App Notification' },
                  { value: 'email', label: 'Email (Sandbox)' },
                  { value: 'sms', label: 'SMS (Sandbox)' },
                ]}
              />

              <Input
                label="Scheduled time"
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                required
              />
            </div>

            <Textarea
              label="Operational note (optional)"
              placeholder="e.g., Reminder to arrive 10 minutes early"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              rows={2}
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-[#17324d]">
                <input
                  type="checkbox"
                  checked={sendNow}
                  onChange={(e) => setSendNow(e.target.checked)}
                  className="h-4 w-4 rounded border-[#d0e2ec] text-[#0e7fa3]"
                />
                <span>Send immediately in sandbox mode</span>
              </label>

              <Button
                type="submit"
                size="sm"
                isLoading={submitting}
                loadingText="Submitting..."
              >
                {sendNow ? 'Send Sandbox Reminder' : 'Schedule Reminder'}
              </Button>
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#17324d]">
              Delivery Log ({reminders.length})
            </h3>

            {loading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : reminders.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[#dce8f0] px-4 py-6 text-center text-xs text-[#718497]">
                No reminders have been scheduled for this appointment yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {reminders.map((rem) => {
                  const isBusy = busyReminderId === rem.id;
                  const isEditing = editingId === rem.id;
                  const canMutate =
                    rem.status === 'pending' || rem.status === 'failed';

                  return (
                    <li
                      key={rem.id}
                      className="rounded-2xl border border-[#dce8f0] bg-white p-4 text-sm shadow-2xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold uppercase text-[#17324d]">
                              {rem.channel}
                            </span>
                            <ReminderStatusBadge status={rem.status} />
                            <span className="text-xs text-[#718497]">
                              Attempts: {rem.attemptCount}
                            </span>
                          </div>
                          <p className="text-xs text-[#526476]">
                            Scheduled: {formatDateTime(rem.scheduledFor)}
                            {rem.sentAt
                              ? ` · Sent: ${formatDateTime(rem.sentAt)}`
                              : ''}
                          </p>
                          {rem.note && (
                            <p className="text-xs text-[#17324d]">{rem.note}</p>
                          )}
                        </div>

                        {canMutate && !isEditing && (
                          <div className="flex flex-wrap gap-1.5">
                            {rem.status === 'pending' && (
                              <Button
                                size="sm"
                                isLoading={isBusy}
                                onClick={() =>
                                  void handleReminderAction(rem.id, 'send')
                                }
                              >
                                Send
                              </Button>
                            )}
                            {rem.status === 'failed' && (
                              <Button
                                size="sm"
                                variant="teal"
                                isLoading={isBusy}
                                onClick={() =>
                                  void handleReminderAction(rem.id, 'retry')
                                }
                              >
                                Retry
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingId(rem.id);
                                setEditChannel(rem.channel);
                                setEditScheduledLocal(
                                  toLocalInputValue(rem.scheduledFor)
                                );
                                setEditNote(rem.note ?? '');
                              }}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              isLoading={isBusy}
                              onClick={() =>
                                void handleReminderAction(rem.id, 'cancel')
                              }
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <div className="mt-3 space-y-3 border-t border-[#e8f1f6] pt-3">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <Select
                              label="Channel"
                              value={editChannel}
                              onChange={(e) =>
                                setEditChannel(e.target.value as ReminderChannel)
                              }
                              options={[
                                { value: 'in_app', label: 'In-App' },
                                { value: 'email', label: 'Email' },
                                { value: 'sms', label: 'SMS' },
                              ]}
                            />
                            <Input
                              label="Scheduled time"
                              type="datetime-local"
                              value={editScheduledLocal}
                              onChange={(e) =>
                                setEditScheduledLocal(e.target.value)
                              }
                            />
                          </div>
                          <Input
                            label="Note"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            maxLength={300}
                          />
                          <div className="flex justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setEditingId(null)}
                              disabled={isBusy}
                            >
                              Discard
                            </Button>
                            <Button
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => void handleSaveEdit(rem.id)}
                            >
                              Save Changes
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
