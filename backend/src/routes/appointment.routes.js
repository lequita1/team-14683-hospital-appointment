import { Router } from 'express';
import { bookAppointment } from '../controllers/appointment.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createAppointmentSchema } from '../validators/appointment.validator.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  requireRole('patient', 'receptionist'),
  validate(createAppointmentSchema),
  bookAppointment
);

export default router;
