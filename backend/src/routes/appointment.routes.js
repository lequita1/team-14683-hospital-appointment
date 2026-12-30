import { Router } from 'express';
import {
  bookAppointment,
  getAppointmentById,
  listMyAppointments,
} from '../controllers/appointment.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { objectIdParam } from '../middleware/objectId.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentListQuerySchema,
  createAppointmentSchema,
} from '../validators/appointment.validator.js';

const router = Router();

router.get(
  '/me',
  requireAuth,
  validate({ query: appointmentListQuerySchema }),
  listMyAppointments
);
router.get('/:id', requireAuth, objectIdParam('id'), getAppointmentById);
router.post(
  '/',
  requireAuth,
  requireRole('patient', 'receptionist'),
  validate(createAppointmentSchema),
  bookAppointment
);

export default router;
