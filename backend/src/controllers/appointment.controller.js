import {
  createAppointment,
  getAppointmentById as readAppointmentById,
  listMyAppointments as readMyAppointments,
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
