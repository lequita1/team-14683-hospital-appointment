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
