import {
  createAppointmentReminder,
  listAppointmentReminders,
  updateReminder,
} from '../services/reminder.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeReminder } from '../utils/serializers.js';

export async function getAppointmentReminders(req, res) {
  const reminders = await listAppointmentReminders({
    appointmentId: req.params.id,
    user: req.user,
  });

  return sendSuccess(res, {
    data: reminders.map(serializeReminder),
  });
}

export async function postAppointmentReminder(req, res) {
  const reminder = await createAppointmentReminder({
    appointmentId: req.params.id,
    user: req.user,
    payload: req.validated.body,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message:
      reminder.status === 'sent'
        ? 'Sandbox reminder sent and logged.'
        : 'Sandbox reminder scheduled.',
    data: serializeReminder(reminder),
  });
}

export async function patchReminder(req, res) {
  const reminder = await updateReminder({
    reminderId: req.params.id,
    payload: req.validated.body,
  });

  return sendSuccess(res, {
    message: 'Reminder updated successfully.',
    data: serializeReminder(reminder),
  });
}
