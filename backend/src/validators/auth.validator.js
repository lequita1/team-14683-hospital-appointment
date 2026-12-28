import { z } from 'zod';

export const registerSchema = {
  body: z.object({
    fullName: z
      .string({ error: 'Full name is required.' })
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must not exceed 120 characters.'),
    email: z
      .string({ error: 'Email is required.' })
      .trim()
      .toLowerCase()
      .email('Provide a valid email address.')
      .max(254, 'Email address must not exceed 254 characters.'),
    password: z
      .string({ error: 'Password is required.' })
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must not exceed 128 characters.'),
    // Any client-supplied role is intentionally omitted/stripped to prevent privilege escalation.
  }),
};

export const loginSchema = {
  body: z.object({
    email: z
      .string({ error: 'Email is required.' })
      .trim()
      .toLowerCase()
      .email('Provide a valid email address.')
      .max(254, 'Email address must not exceed 254 characters.'),
    password: z
      .string({ error: 'Password is required.' })
      .min(1, 'Password is required.')
      .max(128, 'Password must not exceed 128 characters.'),
  }),
};
