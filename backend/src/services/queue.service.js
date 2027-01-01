import { env } from '../config/env.js';
import { Appointment } from '../models/Appointment.js';
import { Queue } from '../models/Queue.js';
import { QueueCounter } from '../models/QueueCounter.js';
import { AppError } from '../utils/apiResponse.js';
import { toClinicDateKey } from '../utils/clinicTime.js';
import { runInTransaction } from '../utils/transaction.js';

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
    return await runInTransaction(async (session) => {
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
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.appointmentId === 1) {
      throw duplicateCheckIn();
    }
    throw error;
  }
}
