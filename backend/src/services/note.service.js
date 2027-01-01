import mongoose from 'mongoose';
import { Appointment } from '../models/Appointment.js';
import { AppError } from '../utils/apiResponse.js';
import { assertAppointmentAccess } from './appointmentAccess.js';

function isAllowedVisibility(user, visibility) {
  if (user.role === 'clinician') {
    return visibility === 'clinician_only' || visibility === 'staff_internal';
  }
  if (user.role === 'receptionist') {
    return visibility === 'staff_internal';
  }
  return false;
}

export async function listAppointmentNotes({ appointmentId, user }) {
  const appointment = await Appointment.findById(appointmentId)
    .select('patientId clinicianId +notes')
    .lean();

  if (!appointment) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  await assertAppointmentAccess(appointment, user);

  const visibleNotes = (appointment.notes || []).filter((note) =>
    isAllowedVisibility(user, note.visibility)
  );

  return visibleNotes.sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  );
}

export async function createAppointmentNote({
  appointmentId,
  visibility,
  content,
  user,
}) {
  if (user.role === 'receptionist' && visibility === 'clinician_only') {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Receptionists may only create staff_internal notes.'
    );
  }

  const appointment = await Appointment.findById(appointmentId)
    .select('patientId clinicianId')
    .lean();

  if (!appointment) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  await assertAppointmentAccess(appointment, user);

  const newNote = {
    _id: new mongoose.Types.ObjectId(),
    authorId: new mongoose.Types.ObjectId(user.id),
    authorRole: user.role,
    visibility,
    content,
    createdAt: new Date(),
  };

  const updated = await Appointment.findByIdAndUpdate(
    appointment._id,
    { $push: { notes: newNote } },
    { returnDocument: 'after', runValidators: true }
  ).select('_id');

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  return newNote;
}
