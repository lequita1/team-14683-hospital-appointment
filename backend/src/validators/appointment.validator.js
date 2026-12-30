import { z } from 'zod';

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
