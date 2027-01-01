import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { Appointment } from '../src/models/Appointment.js';
import { Slot } from '../src/models/Slot.js';
import { Queue } from '../src/models/Queue.js';
import { Reminder } from '../src/models/Reminder.js';
import {
  createBookingFixture,
  createSlot,
  resetDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from './helpers/setup.js';

let app;

before(async () => {
  app = await setupTestDatabase();
});

beforeEach(resetDatabase);
after(teardownTestDatabase);

async function book(fixture, slot) {
  const response = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({
      clinicianId: fixture.clinician._id.toString(),
      slotId: slot._id.toString(),
    });
  assert.equal(response.status, 201);
  return response.body.data;
}

test('patient cannot read, cancel, or reschedule another patient appointment', async () => {
  const fixture = await createBookingFixture('ownership');
  const slot = await createSlot({ clinician: fixture.clinician });
  const appointment = await book(fixture, slot);

  const detail = await request(app)
    .get(`/api/v1/appointments/${appointment.id}`)
    .set('Authorization', `Bearer ${fixture.otherPatientToken}`);
  assert.equal(detail.status, 403);

  const cancel = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.otherPatientToken}`)
    .send({});
  assert.equal(cancel.status, 403);

  const newSlot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
  });
  const reschedule = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/reschedule`)
    .set('Authorization', `Bearer ${fixture.otherPatientToken}`)
    .send({ newSlotId: newSlot._id.toString() });
  assert.equal(reschedule.status, 403);

  const stored = await Appointment.findById(appointment.id);
  const storedSlot = await Slot.findById(slot._id);
  assert.equal(stored.status, 'booked');
  assert.equal(stored.slotId.toString(), slot._id.toString());
  assert.equal(storedSlot.status, 'booked');
});

test('cancel releases a slot, permits rebooking, and rejects a second cancel', async () => {
  const fixture = await createBookingFixture('cancel');
  const slot = await createSlot({ clinician: fixture.clinician });
  const appointment = await book(fixture, slot);

  const cancelled = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({ reason: 'Fictional schedule change' });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.status, 'cancelled');

  const released = await Slot.findById(slot._id);
  assert.equal(released.status, 'available');
  assert.equal(released.activeAppointmentId, null);

  const rebooked = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.otherPatientToken}`)
    .send({
      clinicianId: fixture.clinician._id.toString(),
      slotId: slot._id.toString(),
    });
  assert.equal(rebooked.status, 201);

  const secondCancel = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({});
  assert.equal(secondCancel.status, 409);
});

test('cancellation leaves an absent embedded reminder absent', async () => {
  const fixture = await createBookingFixture('cancel-no-reminder');
  const slot = await createSlot({ clinician: fixture.clinician });
  const appointment = await book(fixture, slot);
  await Appointment.updateOne(
    { _id: appointment.id },
    { $unset: { reminder: 1 } }
  );

  const response = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({});
  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, 'cancelled');
  assert.equal(Object.hasOwn(response.body.data, 'reminder'), false);
  assert.equal((await Appointment.findById(appointment.id)).reminder, undefined);
  assert.equal((await Slot.findById(slot._id)).status, 'available');
});

test('reschedule updates in place and leaves the original state on target conflict', async () => {
  const fixture = await createBookingFixture('reschedule');
  const oldSlot = await createSlot({ clinician: fixture.clinician });
  const newSlot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
  });
  const appointment = await book(fixture, oldSlot);

  const rescheduled = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/reschedule`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({ newSlotId: newSlot._id.toString(), reason: 'Fictional reason' });
  assert.equal(rescheduled.status, 200);
  assert.equal(rescheduled.body.data.id, appointment.id);
  assert.equal(rescheduled.body.data.slotId, newSlot._id.toString());

  const [oldStored, newStored] = await Promise.all([
    Slot.findById(oldSlot._id),
    Slot.findById(newSlot._id),
  ]);
  assert.equal(oldStored.status, 'available');
  assert.equal(newStored.status, 'booked');
  assert.equal(newStored.activeAppointmentId.toString(), appointment.id);

  const takenSlot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
  });
  const receptionistBooking = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      clinicianId: fixture.clinician._id.toString(),
      slotId: takenSlot._id.toString(),
      patientId: fixture.otherPatient._id.toString(),
    });
  assert.equal(receptionistBooking.status, 201);

  const conflict = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/reschedule`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({ newSlotId: takenSlot._id.toString() });
  assert.equal(conflict.status, 409);

  const unchanged = await Appointment.findById(appointment.id);
  assert.equal(unchanged.slotId.toString(), newSlot._id.toString());
  assert.equal(unchanged.status, 'booked');
});

test('parallel cancel and reschedule leave consistent slots and appointment state', async () => {
  const fixture = await createBookingFixture('race');
  const oldSlot = await createSlot({ clinician: fixture.clinician });
  const newSlot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
  });
  const appointment = await book(fixture, oldSlot);

  const [cancel, reschedule] = await Promise.all([
    request(app)
      .patch(`/api/v1/appointments/${appointment.id}/cancel`)
      .set('Authorization', `Bearer ${fixture.patientToken}`)
      .send({}),
    request(app)
      .patch(`/api/v1/appointments/${appointment.id}/reschedule`)
      .set('Authorization', `Bearer ${fixture.patientToken}`)
      .send({ newSlotId: newSlot._id.toString() }),
  ]);
  assert.deepEqual(
    [cancel.status, reschedule.status].sort(),
    [200, 409]
  );

  const stored = await Appointment.findById(appointment.id);
  const linkedSlots = await Slot.find({
    activeAppointmentId: appointment.id,
  });
  assert.equal(linkedSlots.length, stored.status === 'cancelled' ? 0 : 1);
  assert.equal(
    linkedSlots[0]?.status === 'booked' || stored.status === 'cancelled',
    true
  );
});

async function createReminders(appointmentId, fixture) {
  return Reminder.create(
    ['pending', 'failed', 'sent'].map((status) => ({
      appointmentId,
      channel: 'in_app',
      scheduledFor: new Date(),
      status,
      sentAt: status === 'sent' ? new Date() : null,
      createdBy: fixture.receptionistUser._id,
    }))
  );
}

test('booked cancellation closes pending and failed reminders but preserves sent records', async () => {
  const fixture = await createBookingFixture('cancel-reminders');
  const slot = await createSlot({ clinician: fixture.clinician });
  const appointment = await book(fixture, slot);
  const reminders = await createReminders(appointment.id, fixture);
  const unrelatedAppointment = await book(
    fixture,
    await createSlot({
      clinician: fixture.clinician,
      startAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
    })
  );
  const unrelatedReminders = await createReminders(unrelatedAppointment.id, fixture);

  const cancelled = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({});
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.reminder.status, 'cancelled');
  for (const reminder of reminders) {
    const stored = await Reminder.findById(reminder._id);
    assert.equal(stored.status, reminder.status === 'sent' ? 'sent' : 'cancelled');
    assert.deepEqual(stored.sentAt, reminder.sentAt);
  }
  for (const reminder of unrelatedReminders) {
    assert.equal((await Reminder.findById(reminder._id)).status, reminder.status);
  }
});

test('checked-in staff cancellation skips the ticket and closes open reminders', async () => {
  const fixture = await createBookingFixture('cancel-queue-reminders');
  const slot = await createSlot({ clinician: fixture.clinician });
  const appointment = await book(fixture, slot);
  await Appointment.updateOne(
    { _id: appointment.id },
    { $set: { status: 'checked_in' } }
  );
  const ticket = await Queue.create({
    appointmentId: appointment.id,
    clinicianId: fixture.clinician._id,
    queueDate: '2027-01-01',
    ticketNumber: 'A-001',
    status: 'in_consultation',
    checkedInAt: new Date(),
    handledBy: fixture.receptionistUser._id,
  });
  const reminders = await createReminders(appointment.id, fixture);

  const cancelled = await request(app)
    .patch(`/api/v1/appointments/${appointment.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({});
  assert.equal(cancelled.status, 200);
  const storedTicket = await Queue.findById(ticket._id);
  assert.equal(storedTicket.status, 'skipped');
  assert.equal(storedTicket.handledBy.toString(), fixture.clinicianUser._id.toString());
  const released = await Slot.findById(slot._id);
  assert.equal(released.status, 'available');
  assert.equal(released.activeAppointmentId, null);
  for (const reminder of reminders) {
    assert.equal(
      (await Reminder.findById(reminder._id)).status,
      reminder.status === 'sent' ? 'sent' : 'cancelled'
    );
  }
});

test('reminder write failure rolls back cancellation, ticket skipping, and slot release', async (context) => {
  const { cancelAppointment } = await import('../src/services/appointment.service.js');
  const fixture = await createBookingFixture('cancel-coordination-rollback');
  const slot = await createSlot({ clinician: fixture.clinician });
  const appointment = await book(fixture, slot);
  await Appointment.updateOne({ _id: appointment.id }, { $set: { status: 'checked_in' } });
  const ticket = await Queue.create({
    appointmentId: appointment.id,
    clinicianId: fixture.clinician._id,
    queueDate: '2027-01-01',
    ticketNumber: 'A-001',
    checkedInAt: new Date(),
    handledBy: fixture.receptionistUser._id,
  });
  const failure = new Error('Simulated reminder write failure');
  context.mock.method(Reminder, 'updateMany', async () => {
    throw failure;
  });
  await assert.rejects(
    cancelAppointment({
      appointmentId: appointment.id,
      user: { id: fixture.receptionistUser._id.toString(), role: 'receptionist' },
    }),
    (error) => error === failure
  );
  const stored = await Appointment.findById(appointment.id);
  assert.equal(stored.status, 'checked_in');
  assert.equal(stored.statusHistory.length, 1);
  assert.equal(stored.reminder.status, 'pending');
  assert.equal((await Queue.findById(ticket._id)).status, 'waiting');
  const claimed = await Slot.findById(slot._id);
  assert.equal(claimed.status, 'booked');
  assert.equal(claimed.activeAppointmentId.toString(), appointment.id);
  assert.equal(claimed.version, 1);
});
