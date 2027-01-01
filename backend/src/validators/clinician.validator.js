import { z } from 'zod';

const pageNumberSchema = z.coerce
  .number({ error: 'Page must be a positive integer.' })
  .int('Page must be a positive integer.')
  .positive('Page must be a positive integer.');

const limitNumberSchema = z.coerce
  .number({ error: 'Limit must be an integer between 1 and 100.' })
  .int('Limit must be an integer between 1 and 100.')
  .min(1, 'Limit must be at least 1.')
  .max(100, 'Limit must not exceed 100.');

const activeFlagSchema = z
  .enum(['true', 'false'], {
    error: 'active must be "true" or "false".',
  })
  .transform((value) => value === 'true');

export const clinicianListQuerySchema = z
  .object({
    search: z
      .string({ error: 'Search term must be a string.' })
      .trim()
      .max(100, 'Search term must not exceed 100 characters.')
      .optional(),
    specialty: z
      .string({ error: 'Specialty filter must be a string.' })
      .trim()
      .max(100, 'Specialty filter must not exceed 100 characters.')
      .optional(),
    department: z
      .string({ error: 'Department filter must be a string.' })
      .trim()
      .max(100, 'Department filter must not exceed 100 characters.')
      .optional(),
    active: activeFlagSchema.optional(),
    page: pageNumberSchema.default(1),
    limit: limitNumberSchema.default(20),
  })
  .strict();
