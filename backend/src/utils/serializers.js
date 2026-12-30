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
