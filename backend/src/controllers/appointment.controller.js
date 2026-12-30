import { createAppointment } from '../services/appointment.service.js';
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
