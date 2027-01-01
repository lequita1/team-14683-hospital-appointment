import { z } from 'zod';

export const checkInSchema = {
  body: z
    .object({
      appointmentId: z.string({ error: 'Appointment ID is required.' }),
    })
    .strict(),
};
