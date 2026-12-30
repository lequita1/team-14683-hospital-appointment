import mongoose from 'mongoose';
import { Appointment } from '../models/Appointment.js';
import { Clinician } from '../models/Clinician.js';
import { AppError } from '../utils/apiResponse.js';
import {
  assertAppointmentAccess,
  getAppointmentListScope,
} from './appointmentAccess.js';
import { claimSlot } from './slot.service.js';
import { findOrCreatePatientForUser, findPatientById } from './patient.service.js';
import { runInTransaction } from '../utils/transaction.js';

const OBJECT_ID_PATTERN = /^[0-9a-f]{24}$/i;
const REMINDER_LEAD_TIME_MS = 24 * 60 * 60 * 1000;
const APPOINTMENT_LIST_FIELDS =
  'patientId clinicianId slotId startAt endAt reasonForVisit status statusHistory reminder createdAt updatedAt';
const CLINICIAN_FIELDS = '_id fullName specialty department';

function validationError(field, issue) {
  return new AppError(
    422,
    'VALIDATION_ERROR',
    'One or more fields failed validation.',
    [{ field, issue }]
  );
}

async function resolvePatientId({ user, requestedPatientId }) {
  if (user.role === 'patient') {
    const patient = await findOrCreatePatientForUser(user);
    return patient._id;
  }

  if (typeof requestedPatientId !== 'string' || requestedPatientId.length === 0) {
    throw validationError('patientId', 'Receptionist bookings require a patientId.');
  }

  if (!OBJECT_ID_PATTERN.test(requestedPatientId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid "patientId" identifier.');
  }

  const patient = await findPatientById(requestedPatientId);
  if (!patient) {
    throw new AppError(404, 'NOT_FOUND', 'Patient not found.');
  }

  return patient._id;
}

function buildReminder(startAt, now) {
  return {
    channel: 'in_app',
    scheduledFor: new Date(
      Math.max(startAt.getTime() - REMINDER_LEAD_TIME_MS, now.getTime())
    ),
    status: 'pending',
  };
}

function isActiveSlotDuplicate(error) {
  return (
    error?.code === 11000 &&
    (error.keyPattern?.slotId === 1 || error.keyValue?.slotId != null)
  );
}

function addClinicianDetails(appointment, cliniciansById) {
  return {
    ...appointment,
    clinician: cliniciansById.get(appointment.clinicianId.toString()) || null,
  };
}

async function attachClinicianDetails(appointments) {
  if (appointments.length === 0) {
    return [];
  }

  const clinicianIds = [
    ...new Map(
      appointments.map((appointment) => [
        appointment.clinicianId.toString(),
        appointment.clinicianId,
      ])
    ).values(),
  ];
  const clinicians = await Clinician.find({ _id: { $in: clinicianIds } })
    .select(CLINICIAN_FIELDS)
    .lean();
  const cliniciansById = new Map(
    clinicians.map((clinician) => [clinician._id.toString(), clinician])
  );

  return appointments.map((appointment) =>
    addClinicianDetails(appointment, cliniciansById)
  );
}

export async function createAppointment({
  clinicianId,
  slotId,
  reasonForVisit,
  patientId: requestedPatientId,
  user,
}) {
  if (
    typeof clinicianId !== 'string' ||
    !OBJECT_ID_PATTERN.test(clinicianId)
  ) {
    throw new AppError(400, 'INVALID_ID', 'Invalid "clinicianId" identifier.');
  }

  if (typeof slotId !== 'string' || !OBJECT_ID_PATTERN.test(slotId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid "slotId" identifier.');
  }

  const clinician = await Clinician.findOne({
    _id: clinicianId,
    isActive: true,
  })
    .select('_id')
    .lean();

  if (!clinician) {
    throw new AppError(404, 'NOT_FOUND', 'Clinician not found.');
  }

  const patientId = await resolvePatientId({
    user,
    requestedPatientId,
  });
  const appointmentId = new mongoose.Types.ObjectId();

  try {
    return await runInTransaction(async (session) => {
      const slot = await claimSlot({
        slotId,
        clinicianId: clinician._id,
        appointmentId,
        session,
      });

      if (!slot) {
        throw new AppError(
          409,
          'SLOT_ALREADY_BOOKED',
          'The selected time slot is no longer available. Please choose another slot.'
        );
      }

      const now = new Date();
      const [appointment] = await Appointment.create(
        [
          {
            _id: appointmentId,
            patientId,
            clinicianId: clinician._id,
            slotId: slot._id,
            startAt: slot.startAt,
            endAt: slot.endAt,
            reasonForVisit,
            status: 'booked',
            statusHistory: [
              {
                status: 'booked',
                changedBy: user.id,
                changedAt: now,
              },
            ],
            reminder: buildReminder(slot.startAt, now),
          },
        ],
        { session }
      );

      return appointment;
    });
  } catch (error) {
    if (isActiveSlotDuplicate(error)) {
      throw new AppError(
        409,
        'SLOT_ALREADY_BOOKED',
        'The selected time slot is no longer available. Please choose another slot.'
      );
    }

    throw error;
  }
}

export async function listMyAppointments({ user, query }) {
  const scope = await getAppointmentListScope(user);
  const meta = {
    page: query.page,
    limit: query.limit,
    total: 0,
    totalPages: 0,
  };

  if (!scope) {
    return { appointments: [], meta };
  }

  const filter = { ...scope };
  if (query.status) {
    filter.status = query.status;
  }

  if (query.from || query.to) {
    filter.startAt = {};
    if (query.from) {
      filter.startAt.$gte = query.from;
    }
    if (query.to) {
      filter.startAt.$lte = query.to;
    }
  }

  const skip = (query.page - 1) * query.limit;
  const [appointments, total] = await Promise.all([
    Appointment.find(filter)
      .select(APPOINTMENT_LIST_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Appointment.countDocuments(filter),
  ]);
  const appointmentsWithClinicians = await attachClinicianDetails(appointments);

  meta.total = total;
  meta.totalPages = Math.ceil(total / query.limit);

  return {
    appointments: appointmentsWithClinicians,
    meta,
  };
}

export async function getAppointmentById({ appointmentId, user }) {
  if (!OBJECT_ID_PATTERN.test(appointmentId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid "id" identifier.');
  }

  const appointment = await Appointment.findById(appointmentId)
    .select(APPOINTMENT_LIST_FIELDS)
    .lean();

  if (!appointment) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  await assertAppointmentAccess(appointment, user);
  const [appointmentWithClinician] = await attachClinicianDetails([appointment]);

  return appointmentWithClinician;
}
