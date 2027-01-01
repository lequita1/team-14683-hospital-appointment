import { Router } from 'express';
import { checkIn } from '../controllers/queue.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { checkInSchema } from '../validators/queue.validator.js';

const router = Router();

router.post(
  '/check-in',
  requireAuth,
  requireRole('receptionist'),
  validate(checkInSchema),
  checkIn
);

export default router;
