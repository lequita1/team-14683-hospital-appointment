import { Router } from 'express';
import { changeQueueStatus, checkIn, getQueue } from '../controllers/queue.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { objectIdParam } from '../middleware/objectId.js';
import { validate } from '../middleware/validate.js';
import {
  checkInSchema,
  queueListQuerySchema,
  queueStatusSchema,
} from '../validators/queue.validator.js';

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

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('receptionist', 'clinician'),
  objectIdParam('id'),
  validate(queueStatusSchema),
  changeQueueStatus
);

export default router;
