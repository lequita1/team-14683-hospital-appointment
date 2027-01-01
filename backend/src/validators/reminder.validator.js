import { z } from 'zod';
import { REMINDER_CHANNELS } from '../models/Reminder.js';

export const REMINDER_ACTIONS = ['send', 'retry', 'cancel'];

const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/i;

function isValidIsoDateTime(value) {
  if (!ISO_DATETIME_PATTERN.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  const parsedDatePart = new Date(`${datePart}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDatePart.getTime()) &&
    parsedDatePart.toISOString().slice(0, 10) === datePart &&
    !Number.isNaN(Date.parse(value))
  );
}

const scheduledForSchema = z
  .string({ error: 'scheduledFor is required.' })
  .trim()
  .refine(
    isValidIsoDateTime,
    'scheduledFor must be a valid ISO-8601 date-time string with a timezone.'
  )
  .transform((value) => new Date(value));

const noteSchema = z
  .string({ error: 'Note must be a string.' })
  .trim()
  .max(300, 'Note must not exceed 300 characters.')
  .optional();

export const createReminderSchema = {
  body: z
    .object({
      channel: z.enum(REMINDER_CHANNELS, {
        error: 'Channel must be "email", "sms", or "in_app".',
      }),
      scheduledFor: scheduledForSchema,
      sendNow: z.boolean({ error: 'sendNow must be a boolean.' }).optional(),
      note: noteSchema,
    })
    .strict(),
};

export const updateReminderSchema = {
  body: z
    .object({
      channel: z
        .enum(REMINDER_CHANNELS, {
          error: 'Channel must be "email", "sms", or "in_app".',
        })
        .optional(),
      scheduledFor: scheduledForSchema.optional(),
      action: z
        .enum(REMINDER_ACTIONS, {
          error: 'Action must be "send", "retry", or "cancel".',
        })
        .optional(),
      note: noteSchema,
    })
    .strict()
    .refine(
      (body) =>
        body.channel !== undefined ||
        body.scheduledFor !== undefined ||
        body.action !== undefined ||
        body.note !== undefined,
      { message: 'Provide at least one field to update.' }
    ),
};
