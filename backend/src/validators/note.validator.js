import { z } from 'zod';

export const NOTE_VISIBILITIES = ['clinician_only', 'staff_internal'];

export const createNoteSchema = {
  body: z
    .object({
      visibility: z.enum(NOTE_VISIBILITIES, {
        error: 'Visibility must be "clinician_only" or "staff_internal".',
      }),
      content: z
        .string({ error: 'Note content is required.' })
        .trim()
        .min(1, 'Note content is required.')
        .max(1000, 'Note content must not exceed 1000 characters.'),
    })
    .strict(),
};
