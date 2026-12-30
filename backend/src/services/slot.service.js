import { Clinician } from '../models/Clinician.js';
import { Slot } from '../models/Slot.js';
import { AppError } from '../utils/apiResponse.js';

const DEFAULT_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

export async function claimSlot({
  slotId,
  clinicianId,
  appointmentId,
  session,
}) {
  return Slot.findOneAndUpdate(
    {
      _id: slotId,
      clinicianId,
      status: 'available',
      startAt: { $gt: new Date() },
    },
    {
      $set: {
        status: 'booked',
        activeAppointmentId: appointmentId,
      },
      $inc: { version: 1 },
    },
    { returnDocument: 'after', session }
  );
}

export async function releaseSlot({
  slotId,
  appointmentId,
  session,
}) {
  return Slot.findOneAndUpdate(
    {
      _id: slotId,
      activeAppointmentId: appointmentId,
    },
    {
      $set: {
        status: 'available',
        activeAppointmentId: null,
      },
      $inc: { version: 1 },
    },
    { returnDocument: 'after', session }
  );
}

export async function listClinicianSlots({ clinicianId, query, user }) {
  const clinician = await Clinician.findOne({
    _id: clinicianId,
    isActive: true,
  })
    .select('_id userId')
    .lean();

  if (!clinician) {
    throw new AppError(404, 'NOT_FOUND', 'Clinician not found.');
  }

  const now = new Date();
  const from = query.from || now;
  const to = query.to || new Date(now.getTime() + DEFAULT_WINDOW_MS);

  if (to < from) {
    throw new AppError(
      422,
      'VALIDATION_ERROR',
      'One or more fields failed validation.',
      [{ field: 'to', issue: 'to must be on or after from.' }]
    );
  }

  const isAssignedClinician =
    user?.role === 'clinician' && clinician.userId.toString() === user.id;
  const canViewAllStatuses =
    user?.role === 'receptionist' || isAssignedClinician;
  const startAt = { $gte: from, $lte: to };
  const filters = {
    clinicianId: clinician._id,
    startAt,
  };

  if (canViewAllStatuses) {
    if (query.status) {
      filters.status = query.status;
    }
  } else {
    filters.status = 'available';
    startAt.$gt = now;
  }

  const slots = await Slot.find(filters).sort({ startAt: 1 }).lean();

  return {
    slots,
    includeActiveAppointmentId: canViewAllStatuses,
  };
}
