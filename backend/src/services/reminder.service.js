import { env } from '../config/env.js';
import { Appointment } from '../models/Appointment.js';
import { Reminder } from '../models/Reminder.js';
import { AppError } from '../utils/apiResponse.js';
import { runInTransaction } from '../utils/transaction.js';
import { assertAppointmentAccess } from './appointmentAccess.js';

const TERMINAL_APPOINTMENT_STATUSES = ['cancelled', 'completed'];

function assertSandboxMode() {
  if (env.REMINDER_PROVIDER_MODE !== 'sandbox') {
    throw new AppError(
      503,
      'REMINDER_PROVIDER_UNAVAILABLE',
      'Only REMINDER_PROVIDER_MODE=sandbox is supported in this environment.'
    );
  }
}

function buildAppointmentReminderSummary(reminder) {
  const summary = {
    channel: reminder.channel,
    scheduledFor: reminder.scheduledFor,
    status: reminder.status,
  };

  if (reminder.sentAt) {
    summary.sentAt = reminder.sentAt;
  }

  return summary;
}

export async function listAppointmentReminders({ appointmentId, user }) {
  const appointment = await Appointment.findById(appointmentId)
    .select('patientId clinicianId')
    .lean();

  if (!appointment) {
    throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  }

  await assertAppointmentAccess(appointment, user);

  return Reminder.find({ appointmentId: appointment._id })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
}

export async function createAppointmentReminder({
  appointmentId,
  user,
  payload,
}) {
  assertSandboxMode();

  return runInTransaction(async (session) => {
    const appointment = await Appointment.findById(appointmentId)
      .select('_id status')
      .session(session)
      .lean();

    if (!appointment) {
      throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
    }

    if (TERMINAL_APPOINTMENT_STATUSES.includes(appointment.status)) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Reminders cannot be scheduled for cancelled or completed appointments.'
      );
    }

    const now = new Date();
    const shouldSendNow = payload.sendNow === true;

    const [reminder] = await Reminder.create(
      [
        {
          appointmentId: appointment._id,
          channel: payload.channel,
          scheduledFor: payload.scheduledFor,
          status: shouldSendNow ? 'sent' : 'pending',
          sentAt: shouldSendNow ? now : null,
          attemptCount: shouldSendNow ? 1 : 0,
          mode: 'sandbox',
          ...(payload.note !== undefined ? { note: payload.note } : {}),
          createdBy: user.id,
        },
      ],
      { session }
    );

    await Appointment.findByIdAndUpdate(
      appointment._id,
      { $set: { reminder: buildAppointmentReminderSummary(reminder) } },
      { session }
    );

    return reminder;
  });
}

export async function updateReminder({ reminderId, payload }) {
  assertSandboxMode();

  return runInTransaction(async (session) => {
    const reminder = await Reminder.findById(reminderId).session(session);
    if (!reminder) {
      throw new AppError(404, 'NOT_FOUND', 'Reminder not found.');
    }

    const { channel, scheduledFor, action, note } = payload;
    const hasFieldEdits =
      channel !== undefined ||
      scheduledFor !== undefined ||
      note !== undefined;

    if (action) {
      const now = new Date();
      if (action === 'send') {
        if (reminder.status !== 'pending') {
          throw new AppError(
            409,
            'INVALID_STATE_TRANSITION',
            'Only pending reminders can be sent.'
          );
        }
        reminder.status = 'sent';
        reminder.sentAt = now;
        reminder.attemptCount += 1;
      } else if (action === 'retry') {
        if (reminder.status !== 'failed') {
          throw new AppError(
            409,
            'INVALID_STATE_TRANSITION',
            'Only failed reminders can be retried.'
          );
        }
        reminder.status = 'sent';
        reminder.sentAt = now;
        reminder.attemptCount += 1;
      } else if (action === 'cancel') {
        if (reminder.status !== 'pending' && reminder.status !== 'failed') {
          throw new AppError(
            409,
            'INVALID_STATE_TRANSITION',
            'Only pending or failed reminders can be cancelled.'
          );
        }
        reminder.status = 'cancelled';
      }
    } else if (
      hasFieldEdits &&
      reminder.status !== 'pending' &&
      reminder.status !== 'failed'
    ) {
      throw new AppError(
        409,
        'INVALID_STATE_TRANSITION',
        'Sent or cancelled reminders cannot be edited.'
      );
    }

    if (channel !== undefined) {
      reminder.channel = channel;
    }
    if (scheduledFor !== undefined) {
      reminder.scheduledFor = scheduledFor;
    }
    if (note !== undefined) {
      reminder.note = note;
    }

    await reminder.save({ session });

    const latest = await Reminder.findOne({
      appointmentId: reminder.appointmentId,
    })
      .sort({ createdAt: -1, _id: -1 })
      .select('_id')
      .session(session)
      .lean();

    if (latest && latest._id.toString() === reminder._id.toString()) {
      await Appointment.findByIdAndUpdate(
        reminder.appointmentId,
        { $set: { reminder: buildAppointmentReminderSummary(reminder) } },
        { session }
      );
    }

    return reminder;
  });
}
