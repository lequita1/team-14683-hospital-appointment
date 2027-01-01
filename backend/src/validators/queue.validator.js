import { z } from 'zod';
import { QUEUE_STATUSES } from '../models/Queue.js';

export const queueStatusSchema = {
  body: z.object({ status: z.enum(QUEUE_STATUSES) }).strict(),
};

export const queueListQuerySchema = z
  .object({
    date: z.iso.date().optional(),
    clinicianId: z.unknown().optional(),
    status: z.enum(QUEUE_STATUSES).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  })
  .strict()
  .superRefine((query, context) => {
    if (!Number.isSafeInteger((query.page - 1) * query.limit)) {
      context.addIssue({
        code: 'custom',
        path: ['page'],
        message: 'Requested page is too large.',
      });
    }
  });

export const checkInSchema = {
  body: z
    .object({
      appointmentId: z.string({ error: 'Appointment ID is required.' }),
    })
    .strict(),
};
