import { Router } from 'express';
import { checkIn, getQueue } from '../controllers/queue.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { checkInSchema, queueListQuerySchema } from '../validators/queue.validator.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  requireRole('receptionist', 'clinician'),
  validate({ query: queueListQuerySchema }),
  getQueue
);

router.post(
  '/check-in',
  requireAuth,
  requireRole('receptionist'),
  validate(checkInSchema),
  checkIn
);

export default router;
