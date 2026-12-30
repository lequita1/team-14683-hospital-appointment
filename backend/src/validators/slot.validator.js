import { z } from 'zod';
import { SLOT_STATUSES } from '../models/Slot.js';

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/i;

function isValidCalendarDate(datePart) {
  if (!DATE_ONLY_PATTERN.test(datePart)) {
    return false;
  }

  const parsedDate = new Date(`${datePart}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === datePart
  );
}

function parseDateQuery(value, isEndDate) {
  if (DATE_ONLY_PATTERN.test(value)) {
    const time = isEndDate ? '23:59:59.999' : '00:00:00.000';
    return new Date(`${value}T${time}Z`);
  }

  return new Date(value);
}

function dateQuerySchema(isEndDate) {
  return z
    .string()
    .trim()
    .refine(
      (value) => {
        if (DATE_ONLY_PATTERN.test(value)) {
          return isValidCalendarDate(value);
        }

        const datePart = value.slice(0, 10);
        return (
          ISO_DATETIME_PATTERN.test(value) &&
          isValidCalendarDate(datePart) &&
          !Number.isNaN(Date.parse(value))
        );
      },
      'Provide a valid ISO date or ISO date-time with a timezone.'
    )
    .transform((value) => parseDateQuery(value, isEndDate));
}

export const slotQuerySchema = z
  .object({
    from: dateQuerySchema(false).optional(),
    to: dateQuerySchema(true).optional(),
    status: z.enum(SLOT_STATUSES).optional(),
  })
  .strict()
  .superRefine((query, context) => {
    if (query.from && query.to && query.to < query.from) {
      context.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'to must be on or after from.',
      });
    }
  });
