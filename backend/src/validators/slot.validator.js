import { z } from 'zod';
import { SLOT_STATUSES } from '../models/Slot.js';
import { dateQuerySchema } from './dateQuery.js';

export const slotQuerySchema = z
  .object({
    from: dateQuerySchema().optional(),
    to: dateQuerySchema({ isEndDate: true }).optional(),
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
