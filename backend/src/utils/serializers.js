export function serializeQueueEntry(entry) {
  const serialized = {
    id: entry._id.toString(),
    appointmentId: entry.appointmentId.toString(),
    clinicianId: entry.clinicianId.toString(),
    queueDate: entry.queueDate,
    ticketNumber: entry.ticketNumber,
    status: entry.status,
    checkedInAt: entry.checkedInAt.toISOString(),
    calledAt: entry.calledAt ? entry.calledAt.toISOString() : null,
    completedAt: entry.completedAt ? entry.completedAt.toISOString() : null,
    handledBy: entry.handledBy.toString(),
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };

  if (Object.hasOwn(entry, 'patient')) {
    serialized.patient = entry.patient
      ? { id: entry.patient._id.toString(), fullName: entry.patient.fullName }
      : null;
  }
  if (Object.hasOwn(entry, 'clinician')) {
    serialized.clinician = entry.clinician
      ? {
          id: entry.clinician._id.toString(),
          fullName: entry.clinician.fullName,
          specialty: entry.clinician.specialty,
          department: entry.clinician.department,
        }
      : null;
  }

  return serialized;
}

export function serializeClinician(clinician) {
  const serialized = {
    id: clinician._id.toString(),
    fullName: clinician.fullName,
    specialty: clinician.specialty,
    department: clinician.department,
    isActive: Boolean(clinician.isActive),
  };

  if (clinician.bio !== undefined) {
    serialized.bio = clinician.bio;
  }

  return serialized;
}

export function serializeSlot(slot, { includeActiveAppointmentId = false } = {}) {
  const serialized = {
    id: slot._id.toString(),
    clinicianId: slot.clinicianId.toString(),
    scheduleId: slot.scheduleId.toString(),
    startAt: slot.startAt.toISOString(),
    endAt: slot.endAt.toISOString(),
    status: slot.status,
  };

  if (includeActiveAppointmentId) {
    serialized.activeAppointmentId = slot.activeAppointmentId
      ? slot.activeAppointmentId.toString()
      : null;
  }

  return serialized;
}

export function serializeAppointment(appointment) {
  const serialized = {
    id: appointment._id.toString(),
    patientId: appointment.patientId.toString(),
    clinicianId: appointment.clinicianId.toString(),
    slotId: appointment.slotId.toString(),
    startAt: appointment.startAt.toISOString(),
    endAt: appointment.endAt.toISOString(),
    status: appointment.status,
    statusHistory: appointment.statusHistory.map((entry) => {
      const serializedEntry = {
        status: entry.status,
        changedBy: entry.changedBy.toString(),
        changedAt: entry.changedAt.toISOString(),
      };

      if (entry.reason !== undefined) {
        serializedEntry.reason = entry.reason;
      }

      return serializedEntry;
    }),
    createdAt: appointment.createdAt.toISOString(),
    updatedAt: appointment.updatedAt.toISOString(),
  };

  if (appointment.reasonForVisit !== undefined) {
    serialized.reasonForVisit = appointment.reasonForVisit;
  }

  if (appointment.reminder) {
    serialized.reminder = {
      channel: appointment.reminder.channel,
      scheduledFor: appointment.reminder.scheduledFor.toISOString(),
      status: appointment.reminder.status,
    };

    if (appointment.reminder.sentAt !== undefined) {
      serialized.reminder.sentAt = appointment.reminder.sentAt.toISOString();
    }
  }

  if (Object.hasOwn(appointment, 'clinician')) {
    serialized.clinician = appointment.clinician
      ? {
          id: appointment.clinician._id.toString(),
          fullName: appointment.clinician.fullName,
          specialty: appointment.clinician.specialty,
          department: appointment.clinician.department,
        }
      : null;
  }

  return serialized;
}

export function serializeAppointmentNote(note) {
  return {
    id: note._id.toString(),
    authorId: note.authorId.toString(),
    authorRole: note.authorRole,
    visibility: note.visibility,
    content: note.content,
    createdAt:
      note.createdAt instanceof Date
        ? note.createdAt.toISOString()
        : new Date(note.createdAt).toISOString(),
  };
}

export function serializeReminder(reminder) {
  const serialized = {
    id: reminder._id.toString(),
    appointmentId: reminder.appointmentId.toString(),
    channel: reminder.channel,
    scheduledFor:
      reminder.scheduledFor instanceof Date
        ? reminder.scheduledFor.toISOString()
        : new Date(reminder.scheduledFor).toISOString(),
    status: reminder.status,
    sentAt: reminder.sentAt
      ? reminder.sentAt instanceof Date
        ? reminder.sentAt.toISOString()
        : new Date(reminder.sentAt).toISOString()
      : null,
    attemptCount: reminder.attemptCount,
    mode: reminder.mode,
    createdBy: reminder.createdBy.toString(),
    createdAt:
      reminder.createdAt instanceof Date
        ? reminder.createdAt.toISOString()
        : new Date(reminder.createdAt).toISOString(),
    updatedAt:
      reminder.updatedAt instanceof Date
        ? reminder.updatedAt.toISOString()
        : new Date(reminder.updatedAt).toISOString(),
  };

  if (reminder.note !== undefined) {
    serialized.note = reminder.note;
  }

  return serialized;
}
