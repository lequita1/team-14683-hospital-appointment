import { Router } from 'express';
import {
  bookAppointment,
  cancelAppointmentById,
  getAppointmentById,
  listMyAppointments,
  rescheduleAppointmentById,
} from '../controllers/appointment.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { objectIdParam } from '../middleware/objectId.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentListQuerySchema,
  cancelAppointmentSchema,
  createAppointmentSchema,
  rescheduleAppointmentSchema,
} from '../validators/appointment.validator.js';

const router = Router();

router.get(
  '/me',
  requireAuth,
  validate({ query: appointmentListQuerySchema }),
  listMyAppointments
);
router.get('/:id', requireAuth, objectIdParam('id'), getAppointmentById);
router.patch(
  '/:id/cancel',
  requireAuth,
  objectIdParam('id'),
  validate(cancelAppointmentSchema),
  cancelAppointmentById
);
router.patch(
  '/:id/reschedule',
  requireAuth,
  requireRole('patient', 'receptionist'),
  objectIdParam('id'),
  validate(rescheduleAppointmentSchema),
  rescheduleAppointmentById
);
router.post(
  '/',
  requireAuth,
  requireRole('patient', 'receptionist'),
  validate(createAppointmentSchema),
  bookAppointment
);

export default router;
