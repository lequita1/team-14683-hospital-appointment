import {
  createAppointmentNote,
  listAppointmentNotes,
} from '../services/note.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeAppointmentNote } from '../utils/serializers.js';

export async function getAppointmentNotes(req, res) {
  const notes = await listAppointmentNotes({
    appointmentId: req.params.id,
    user: req.user,
  });

  return sendSuccess(res, {
    data: notes.map(serializeAppointmentNote),
  });
}

export async function postAppointmentNote(req, res) {
  const note = await createAppointmentNote({
    appointmentId: req.params.id,
    visibility: req.validated.body.visibility,
    content: req.validated.body.content,
    user: req.user,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Appointment note added.',
    data: serializeAppointmentNote(note),
  });
}
