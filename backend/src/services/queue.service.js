import { env } from '../config/env.js';
import { Appointment } from '../models/Appointment.js';
import { Clinician } from '../models/Clinician.js';
import { Patient } from '../models/Patient.js';
import { Queue } from '../models/Queue.js';
import { QueueCounter } from '../models/QueueCounter.js';
import { AppError } from '../utils/apiResponse.js';
import { toClinicDateKey } from '../utils/clinicTime.js';
import { runInTransaction } from '../utils/transaction.js';

const NEXT_QUEUE_STATUSES = {
  waiting: ['called', 'skipped'],
  called: ['in_consultation', 'skipped'],
  in_consultation: ['completed', 'skipped'],
  completed: [],
  skipped: [],
};

export async function updateQueueStatus({ queueId, status, user }) {
  const entry = await Queue.findById(queueId).lean();
  if (!entry) {
    throw new AppError(404, 'NOT_FOUND', 'Queue ticket not found.');
  }

  if (user.role === 'clinician') {
    const clinician = await Clinician.findOne({ userId: user.id })
      .select('_id')
      .lean();
    if (!clinician || clinician._id.toString() !== entry.clinicianId.toString()) {
      throw new AppError(403, 'FORBIDDEN', 'You are not assigned to this queue ticket.');
    }
  } else if (user.role !== 'receptionist') {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to update the queue.');
  }

  if (!NEXT_QUEUE_STATUSES[entry.status].includes(status)) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'The requested queue status transition is not allowed.'
    );
  }

  const updated = await runInTransaction(async (session) => {
    const now = new Date();
    const changes = { status, handledBy: user.id };
    if (status === 'called') {
      changes.calledAt = now;
    } else if (status === 'completed') {
      changes.completedAt = now;
    }

    const ticket = await Queue.findOneAndUpdate(
      { _id: entry._id, status: entry.status },
      { $set: changes },
      { returnDocument: 'after', session }
    );
    if (!ticket) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'The queue ticket changed before it could be updated.'
      );
    }

    if (status === 'completed') {
      const appointment = await Appointment.findOneAndUpdate(
        { _id: entry.appointmentId, status: 'checked_in' },
        {
          $set: { status: 'completed' },
          $push: {
            statusHistory: {
              status: 'completed',
              changedBy: user.id,
              changedAt: now,
            },
          },
        },
        { returnDocument: 'after', session }
      );
      if (!appointment) {
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          'Only checked-in appointments can be completed.'
        );
      }
    }

    return ticket;
  });

  const [entryWithSummaries] = await attachQueueSummaries([updated.toObject()]);
  return entryWithSummaries;
}

export async function attachQueueSummaries(entries) {
  if (entries.length === 0) {
    return [];
  }

  const uniqueIds = (ids) => [
    ...new Map(ids.map((id) => [id.toString(), id])).values(),
  ];
  const [appointments, clinicians] = await Promise.all([
    Appointment.find({
      _id: { $in: uniqueIds(entries.map((entry) => entry.appointmentId)) },
    })
      .select('_id patientId')
      .lean(),
    Clinician.find({
      _id: { $in: uniqueIds(entries.map((entry) => entry.clinicianId)) },
    })
      .select('_id fullName specialty department')
      .lean(),
  ]);
  const patients = await Patient.find({
    _id: { $in: uniqueIds(appointments.map((appointment) => appointment.patientId)) },
  })
    .select('_id fullName')
    .lean();
  const patientById = new Map(
    patients.map((patient) => [patient._id.toString(), patient])
  );
  const patientByAppointmentId = new Map(
    appointments.map((appointment) => [
      appointment._id.toString(),
      patientById.get(appointment.patientId.toString()) || null,
    ])
  );
  const clinicianById = new Map(
    clinicians.map((clinician) => [clinician._id.toString(), clinician])
  );

  return entries.map((entry) => ({
    ...entry,
    patient: patientByAppointmentId.get(entry.appointmentId.toString()) || null,
    clinician: clinicianById.get(entry.clinicianId.toString()) || null,
  }));
}

export async function listQueue({ query, user }) {
  const filter = {
    queueDate: query.date || toClinicDateKey(new Date(), env.CLINIC_UTC_OFFSET_MINUTES),
  };
  const meta = { page: query.page, limit: query.limit, total: 0, totalPages: 0 };

  if (user.role === 'clinician') {
    const clinician = await Clinician.findOne({ userId: user.id })
      .select('_id')
      .lean();
    if (!clinician) {
      return { entries: [], meta };
    }
    filter.clinicianId = clinician._id;
  } else if (user.role === 'receptionist') {
    if (query.clinicianId !== undefined) {
      if (
        typeof query.clinicianId !== 'string' ||
        !/^[0-9a-f]{24}$/i.test(query.clinicianId)
      ) {
        throw new AppError(400, 'INVALID_ID', 'Invalid "clinicianId" identifier.');
      }
      filter.clinicianId = query.clinicianId;
    }
  } else {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission to view the queue.');
  }

  if (query.status) {
    filter.status = query.status;
  }

  const [entries, total] = await Promise.all([
    Queue.find(filter)
      .sort({ checkedInAt: 1, _id: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Queue.countDocuments(filter),
  ]);
  meta.total = total;
  meta.totalPages = Math.ceil(total / query.limit);

  return { entries: await attachQueueSummaries(entries), meta };
}

function duplicateCheckIn() {
  return new AppError(
    409,
    'DUPLICATE_ENTRY',
    'This appointment already has a queue ticket.'
  );
}

async function ensureDailyCounter(queueDate) {
  try {
    await QueueCounter.updateOne(
      { _id: queueDate },
      { $setOnInsert: { seq: 0 } },
      { upsert: true }
    );
  } catch (error) {
    if (
      error.code !== 11000 ||
      error.keyPattern?._id !== 1 ||
      !(await QueueCounter.exists({ _id: queueDate }))
    ) {
      throw error;
    }
  }
}

export async function checkInAppointment({ appointmentId, user }) {
  if (!/^[0-9a-f]{24}$/i.test(appointmentId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid "appointmentId" identifier.');
  }

  const appointment = await Appointment.findById(appointmentId)
    .select('_id status startAt')
    .lean();
  if (!appointment) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  if (await Queue.exists({ appointmentId })) {
    throw duplicateCheckIn();
  }

  if (appointment.status !== 'booked') {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'Only booked appointments can be checked in.'
    );
  }

  const now = new Date();
  const queueDate = toClinicDateKey(now, env.CLINIC_UTC_OFFSET_MINUTES);
  if (
    toClinicDateKey(appointment.startAt, env.CLINIC_UTC_OFFSET_MINUTES) !== queueDate
  ) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      'Appointments can only be checked in on their clinic-local appointment date.'
    );
  }

  await ensureDailyCounter(queueDate);

  try {
    const entry = await runInTransaction(async (session) => {
      const checkedIn = await Appointment.findOneAndUpdate(
        {
          _id: appointmentId,
          status: 'booked',
          startAt: appointment.startAt,
        },
        {
          $set: { status: 'checked_in' },
          $push: {
            statusHistory: {
              status: 'checked_in',
              changedBy: user.id,
              changedAt: now,
            },
          },
        },
        { returnDocument: 'after', session }
      );

      if (!checkedIn) {
        throw new AppError(
          409,
          'INVALID_STATE_TRANSITION',
          'The appointment changed before it could be checked in.'
        );
      }

      const counter = await QueueCounter.findOneAndUpdate(
        { _id: queueDate },
        { $inc: { seq: 1 } },
        { returnDocument: 'after', session }
      );
      if (!counter || !Number.isSafeInteger(counter.seq) || counter.seq < 1) {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          'Unable to allocate a queue ticket number.'
        );
      }

      const [entry] = await Queue.create(
        [
          {
            appointmentId: checkedIn._id,
            clinicianId: checkedIn.clinicianId,
            queueDate,
            ticketNumber: `A-${String(counter.seq).padStart(3, '0')}`,
            status: 'waiting',
            checkedInAt: now,
            handledBy: user.id,
          },
        ],
        { session }
      );
      return entry;
    });
    const [entryWithSummaries] = await attachQueueSummaries([entry.toObject()]);
    return entryWithSummaries;
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.appointmentId === 1) {
      throw duplicateCheckIn();
    }
    throw error;
  }
}
