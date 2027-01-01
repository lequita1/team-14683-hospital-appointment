import { z } from 'zod';
import { APPOINTMENT_STATUSES } from '../models/Appointment.js';
import { dateQuerySchema } from './dateQuery.js';

const pageNumberSchema = z.coerce.number().int().positive();

export const createAppointmentSchema = {
  body: z
    .object({
      clinicianId: z.string({ error: 'Clinician ID is required.' }),
      slotId: z.string({ error: 'Slot ID is required.' }),
      patientId: z.unknown().optional(),
      reasonForVisit: z
        .string()
        .trim()
        .max(300, 'Reason for visit must not exceed 300 characters.')
        .optional(),
    })
    .strict(),
};

export const appointmentListQuerySchema = z
  .object({
    status: z.enum(APPOINTMENT_STATUSES).optional(),
    from: dateQuerySchema().optional(),
    to: dateQuerySchema({ isEndDate: true }).optional(),
    page: pageNumberSchema.default(1),
    limit: pageNumberSchema.max(100).default(20),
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

export const cancelAppointmentSchema = {
  body: z
    .object({
      reason: z
        .string()
        .trim()
        .max(300, 'Cancellation reason must not exceed 300 characters.')
        .optional(),
    })
    .strict()
    .default({}),
};

export const rescheduleAppointmentSchema = {
  body: z
    .object({
      newSlotId: z.string({ error: 'New slot ID is required.' }),
      reason: z
        .string()
        .trim()
        .max(300, 'Reschedule reason must not exceed 300 characters.')
        .optional(),
    })
    .strict(),
};
