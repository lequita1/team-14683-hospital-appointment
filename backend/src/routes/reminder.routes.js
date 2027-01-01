import { Router } from 'express';
import { patchReminder } from '../controllers/reminder.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { objectIdParam } from '../middleware/objectId.js';
import { validate } from '../middleware/validate.js';
import { updateReminderSchema } from '../validators/reminder.validator.js';

const router = Router();

router.patch(
  '/:id',
  requireAuth,
  requireRole('receptionist'),
  objectIdParam('id'),
  validate(updateReminderSchema),
  patchReminder
);

export default router;
