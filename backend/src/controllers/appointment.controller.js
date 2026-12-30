import {
  cancelAppointment,
  createAppointment,
  getAppointmentById as readAppointmentById,
  listMyAppointments as readMyAppointments,
  rescheduleAppointment,
} from '../services/appointment.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeAppointment } from '../utils/serializers.js';

export async function bookAppointment(req, res) {
  const appointment = await createAppointment({
    ...req.validated.body,
    user: req.user,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Appointment booked successfully.',
    data: serializeAppointment(appointment),
  });
}

export async function listMyAppointments(req, res) {
  const result = await readMyAppointments({
    user: req.user,
    query: req.validated.query,
  });

  return sendSuccess(res, {
    data: result.appointments.map(serializeAppointment),
    meta: result.meta,
  });
}

export async function getAppointmentById(req, res) {
  const appointment = await readAppointmentById({
    appointmentId: req.params.id,
    user: req.user,
  });

  return sendSuccess(res, {
    data: serializeAppointment(appointment),
  });
}

export async function cancelAppointmentById(req, res) {
  const appointment = await cancelAppointment({
    appointmentId: req.params.id,
    reason: req.validated.body.reason,
    user: req.user,
  });

  return sendSuccess(res, {
    message: 'Appointment cancelled successfully.',
    data: serializeAppointment(appointment),
  });
}

export async function rescheduleAppointmentById(req, res) {
  const appointment = await rescheduleAppointment({
    appointmentId: req.params.id,
    newSlotId: req.validated.body.newSlotId,
    reason: req.validated.body.reason,
    user: req.user,
  });

  return sendSuccess(res, {
    message: 'Appointment rescheduled successfully.',
    data: serializeAppointment(appointment),
  });
}
