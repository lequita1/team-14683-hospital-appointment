import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { Appointment } from '../src/models/Appointment.js';
import { Queue } from '../src/models/Queue.js';
import { QueueCounter } from '../src/models/QueueCounter.js';
import { Slot } from '../src/models/Slot.js';
import { Reminder } from '../src/models/Reminder.js';
import {
  createBookingFixture,
  createUser,
  createSlot,
  resetDatabase,
  setupTestDatabase,
  teardownTestDatabase,
  tokenFor,
} from './helpers/setup.js';

let app;
before(async () => {
  app = await setupTestDatabase();
});
beforeEach(resetDatabase);
after(teardownTestDatabase);

async function createAppointment(fixture, overrides = {}) {
  const startAt = new Date();
  return Appointment.create({
    patientId: fixture.patient._id,
    clinicianId: fixture.clinician._id,
    slotId: new mongoose.Types.ObjectId(),
    startAt,
    endAt: new Date(startAt.getTime() + 30 * 60 * 1000),
    status: 'booked',
    statusHistory: [
      { status: 'booked', changedBy: fixture.patientUser._id, changedAt: startAt },
    ],
    ...overrides,
  });
}

function checkIn(appointmentId, token) {
  return request(app)
    .post('/api/v1/queue/check-in')
    .set('Authorization', `Bearer ${token}`)
    .send({ appointmentId: appointmentId.toString() });
}

test('check-in creates a ticket, updates history, and rejects a repeat', async () => {
  const fixture = await createBookingFixture('queue-check-in');
  const appointment = await createAppointment(fixture);
  const response = await checkIn(appointment._id, fixture.receptionistToken);
  assert.equal(response.status, 201);
  assert.equal(response.body.message, 'Patient checked in and added to queue.');
  assert.equal(response.body.data.ticketNumber, 'A-001');
  assert.equal(response.body.data.status, 'waiting');
  assert.equal(response.body.data.appointmentId, appointment._id.toString());
  assert.equal(response.body.data.handledBy, fixture.receptionistUser._id.toString());
  assert.deepEqual(response.body.data.patient, {
    id: fixture.patient._id.toString(),
    fullName: fixture.patient.fullName,
  });
  assert.deepEqual(response.body.data.clinician, {
    id: fixture.clinician._id.toString(),
    fullName: fixture.clinician.fullName,
    specialty: fixture.clinician.specialty,
    department: fixture.clinician.department,
  });
  const stored = await Appointment.findById(appointment._id);
  assert.equal(stored.status, 'checked_in');
  assert.equal(stored.statusHistory.at(-1).status, 'checked_in');
  assert.equal(stored.statusHistory.at(-1).changedBy.toString(), fixture.receptionistUser._id.toString());
  const repeated = await checkIn(appointment._id, fixture.receptionistToken);
  assert.equal(repeated.status, 409);
  assert.equal(repeated.body.error.code, 'DUPLICATE_ENTRY');
  assert.equal(await Queue.countDocuments(), 1);
  assert.equal((await QueueCounter.findOne()).seq, 1);
});

test('parallel check-ins of the same appointment create only one ticket', async () => {
  const fixture = await createBookingFixture('queue-duplicate');
  const appointment = await createAppointment(fixture);
  const responses = await Promise.all([
    checkIn(appointment._id, fixture.receptionistToken),
    checkIn(appointment._id, fixture.receptionistToken),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [201, 409]);
  assert.equal(await Queue.countDocuments(), 1);
  assert.equal((await QueueCounter.findOne()).seq, 1);
  assert.equal(
    (await Appointment.findById(appointment._id)).statusHistory.length,
    2
  );
});

test('ten first-of-day concurrent check-ins allocate unique sequential tickets', async () => {
  const fixture = await createBookingFixture('queue-concurrent');
  const appointments = await Promise.all(
    Array.from({ length: 10 }, () => createAppointment(fixture))
  );
  const responses = await Promise.all(
    appointments.map((appointment) =>
      checkIn(appointment._id, fixture.receptionistToken)
    )
  );
  assert.deepEqual(responses.map((response) => response.status), Array(10).fill(201));
  assert.deepEqual(
    responses.map((response) => response.body.data.ticketNumber).sort(),
    Array.from({ length: 10 }, (_, index) => `A-${String(index + 1).padStart(3, '0')}`)
  );
  assert.equal(await Queue.countDocuments(), 10);
  assert.equal((await QueueCounter.findOne()).seq, 10);
});

test('check-in rejects cancelled and other-day appointments without counter writes', async () => {
  const fixture = await createBookingFixture('queue-date');
  const cancelled = await createAppointment(fixture, { status: 'cancelled' });
  const startAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const otherDay = await createAppointment(fixture, {
    startAt,
    endAt: new Date(startAt.getTime() + 30 * 60 * 1000),
  });
  for (const appointment of [cancelled, otherDay]) {
    const response = await checkIn(appointment._id, fixture.receptionistToken);
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'INVALID_STATE_TRANSITION');
  }
  assert.equal(await Queue.countDocuments(), 0);
  assert.equal(await QueueCounter.countDocuments(), 0);
  assert.equal((await Appointment.findById(otherDay._id)).status, 'booked');
});

test('check-in validates input, existence, and receptionist-only access', async () => {
  const fixture = await createBookingFixture('queue-input');
  assert.equal((await checkIn('invalid', fixture.receptionistToken)).status, 400);
  assert.equal(
    (await checkIn(new mongoose.Types.ObjectId(), fixture.receptionistToken)).status,
    404
  );
  for (const body of [{}, { appointmentId: 'invalid', unknown: true }]) {
    const response = await request(app)
      .post('/api/v1/queue/check-in')
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send(body);
    assert.equal(response.status, 422);
  }
  for (const token of [fixture.patientToken, fixture.clinicianToken]) {
    assert.equal((await checkIn('invalid', token)).status, 403);
  }
  assert.equal(
    (await request(app).post('/api/v1/queue/check-in').send({})).status,
    401
  );
});

test('ticket insert failure rolls back the appointment and counter increment', async (context) => {
  const { checkInAppointment } = await import('../src/services/queue.service.js');
  const fixture = await createBookingFixture('queue-rollback');
  const appointment = await createAppointment(fixture);
  const failure = new Error('Simulated ticket insert failure');
  context.mock.method(Queue, 'create', async () => {
    throw failure;
  });

  await assert.rejects(
    checkInAppointment({
      appointmentId: appointment._id.toString(),
      user: { id: fixture.receptionistUser._id.toString(), role: 'receptionist' },
    }),
    (error) => error === failure
  );
  const stored = await Appointment.findById(appointment._id);
  assert.equal(stored.status, 'booked');
  assert.equal(stored.statusHistory.length, 1);
  assert.equal((await QueueCounter.findOne()).seq, 0);
  assert.equal(await Queue.countDocuments(), 0);
});

test('queue listing defaults to today, includes final statuses, and paginates chronologically', async () => {
  const fixture = await createBookingFixture('queue-list');
  const appointments = await Promise.all(
    Array.from({ length: 3 }, () => createAppointment(fixture))
  );
  const results = [];
  for (const appointment of appointments) {
    const response = await checkIn(appointment._id, fixture.receptionistToken);
    assert.equal(response.status, 201);
    results.push(response.body.data);
  }
  const baseTime = Date.now() - 10_000;
  await Promise.all(results.map((entry, index) =>
    Queue.updateOne(
      { _id: entry.id },
      { $set: {
        checkedInAt: new Date(baseTime + index * 1000),
        status: ['completed', 'skipped', 'waiting'][index],
      } }
    )
  ));
  const oldDate = new Date(`${results[0].queueDate}T00:00:00Z`);
  oldDate.setUTCDate(oldDate.getUTCDate() - 1);
  await Queue.create({
    appointmentId: new mongoose.Types.ObjectId(),
    clinicianId: fixture.clinician._id,
    queueDate: oldDate.toISOString().slice(0, 10),
    ticketNumber: 'A-001',
    checkedInAt: oldDate,
    handledBy: fixture.receptionistUser._id,
  });

  const page = await request(app).get('/api/v1/queue')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .query({ page: 2, limit: 1 });
  assert.equal(page.status, 200);
  assert.equal(page.body.data[0].id, results[1].id);
  assert.equal(page.body.data[0].status, 'skipped');
  assert.deepEqual(page.body.meta, { page: 2, limit: 1, total: 3, totalPages: 3 });
  assert.deepEqual(page.body.data[0].patient, results[1].patient);
  assert.deepEqual(page.body.data[0].clinician, results[1].clinician);
  assert.equal('email' in page.body.data[0].patient, false);
  assert.equal('notes' in page.body.data[0], false);

  const filtered = await request(app).get('/api/v1/queue')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .query({ date: results[0].queueDate, status: 'completed', clinicianId: fixture.clinician._id.toString() });
  assert.equal(filtered.status, 200);
  assert.deepEqual(filtered.body.data.map((entry) => entry.id), [results[0].id]);
  assert.equal(filtered.body.meta.total, 1);

  const old = await request(app).get('/api/v1/queue')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .query({ date: oldDate.toISOString().slice(0, 10) });
  assert.equal(old.status, 200);
  assert.equal(old.body.meta.total, 1);
});

test('clinician listing ignores supplied clinician IDs and returns empty without a profile', async () => {
  const first = await createBookingFixture('queue-scope-first');
  const second = await createBookingFixture('queue-scope-second');
  for (const fixture of [first, second]) {
    const appointment = await createAppointment(fixture);
    assert.equal((await checkIn(appointment._id, fixture.receptionistToken)).status, 201);
  }
  for (const clinicianId of [second.clinician._id.toString(), 'invalid']) {
    const response = await request(app).get('/api/v1/queue')
      .set('Authorization', `Bearer ${first.clinicianToken}`)
      .query({ clinicianId });
    assert.equal(response.status, 200);
    assert.equal(response.body.meta.total, 1);
    assert.equal(response.body.data[0].clinicianId, first.clinician._id.toString());
  }
  const unprofiled = await createUser({ suffix: 'queue-no-profile', role: 'clinician' });
  const empty = await request(app).get('/api/v1/queue')
    .set('Authorization', `Bearer ${tokenFor(unprofiled)}`);
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data, []);
  assert.deepEqual(empty.body.meta, { page: 1, limit: 20, total: 0, totalPages: 0 });
});

test('queue listing rejects unauthorized callers and invalid query parameters', async () => {
  const fixture = await createBookingFixture('queue-list-invalid');
  assert.equal((await request(app).get('/api/v1/queue')).status, 401);
  assert.equal((await request(app).get('/api/v1/queue')
    .set('Authorization', `Bearer ${fixture.patientToken}`)).status, 403);
  for (const query of [
    { date: '2027-02-30' }, { status: 'invalid' }, { page: 0 },
    { limit: 101 }, { unknown: 'value' }, { page: '1.5' },
  ]) {
    const response = await request(app).get('/api/v1/queue')
      .set('Authorization', `Bearer ${fixture.receptionistToken}`).query(query);
    assert.equal(response.status, 422);
    assert.ok(response.body.error.details.length > 0);
  }
  const invalidId = await request(app).get('/api/v1/queue')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .query({ clinicianId: 'invalid' });
  assert.equal(invalidId.status, 400);
  assert.equal(invalidId.body.error.code, 'INVALID_ID');
});

function changeStatus(queueId, status, token) {
  return request(app)
    .patch(`/api/v1/queue/${queueId}/status`)
    .set('Authorization', `Bearer ${token}`)
    .send({ status });
}

test('full queue progression completes the appointment without releasing its slot', async () => {
  const fixture = await createBookingFixture('queue-complete');
  const slot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(),
    status: 'booked',
  });
  const appointment = await createAppointment(fixture, { slotId: slot._id });
  const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
  assert.equal(checkedIn.status, 201);
  const queueId = checkedIn.body.data.id;

  const invalid = await changeStatus(queueId, 'completed', fixture.receptionistToken);
  assert.equal(invalid.status, 409);
  assert.equal((await Queue.findById(queueId)).status, 'waiting');

  for (const status of ['called', 'in_consultation', 'completed']) {
    const response = await changeStatus(queueId, status, fixture.clinicianToken);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.status, status);
    assert.deepEqual(response.body.data.patient, checkedIn.body.data.patient);
    assert.deepEqual(response.body.data.clinician, checkedIn.body.data.clinician);
    assert.equal(response.body.data.handledBy, fixture.clinicianUser._id.toString());
  }
  const ticket = await Queue.findById(queueId);
  const stored = await Appointment.findById(appointment._id);
  assert.ok(ticket.calledAt instanceof Date);
  assert.ok(ticket.completedAt >= ticket.calledAt);
  assert.equal(stored.status, 'completed');
  assert.equal(stored.statusHistory.at(-1).status, 'completed');
  assert.equal(stored.statusHistory.at(-1).changedBy.toString(), fixture.clinicianUser._id.toString());
  assert.equal((await Slot.findById(slot._id)).status, 'booked');
  assert.equal((await changeStatus(queueId, 'skipped', fixture.receptionistToken)).status, 409);
});

test('skipping active tickets preserves checked-in appointments and is final', async () => {
  const fixture = await createBookingFixture('queue-skip');
  for (const currentStatus of ['waiting', 'called', 'in_consultation']) {
    const appointment = await createAppointment(fixture);
    const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
    await Queue.updateOne({ _id: checkedIn.body.data.id }, { $set: { status: currentStatus } });
    const response = await changeStatus(checkedIn.body.data.id, 'skipped', fixture.receptionistToken);
    assert.equal(response.status, 200);
    assert.equal((await Appointment.findById(appointment._id)).status, 'checked_in');
    assert.equal((await changeStatus(checkedIn.body.data.id, 'called', fixture.receptionistToken)).status, 409);
    const repeated = await checkIn(appointment._id, fixture.receptionistToken);
    assert.equal(repeated.status, 409);
    assert.equal(repeated.body.error.code, 'DUPLICATE_ENTRY');
  }
});

test('completion rolls back the ticket if the appointment is no longer checked in', async () => {
  const fixture = await createBookingFixture('queue-complete-rollback');
  const appointment = await createAppointment(fixture);
  const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
  const queueId = checkedIn.body.data.id;
  await Queue.updateOne({ _id: queueId }, { $set: { status: 'in_consultation' } });
  await Appointment.updateOne({ _id: appointment._id }, { $set: { status: 'cancelled' } });
  const response = await changeStatus(queueId, 'completed', fixture.receptionistToken);
  assert.equal(response.status, 409);
  const ticket = await Queue.findById(queueId);
  assert.equal(ticket.status, 'in_consultation');
  assert.equal(ticket.completedAt, null);
});

test('two simultaneous status updates advance a ticket only once', async () => {
  const fixture = await createBookingFixture('queue-transition-race');
  const appointment = await createAppointment(fixture);
  const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
  const responses = await Promise.all([
    changeStatus(checkedIn.body.data.id, 'called', fixture.receptionistToken),
    changeStatus(checkedIn.body.data.id, 'called', fixture.clinicianToken),
  ]);
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await Queue.findById(checkedIn.body.data.id)).status, 'called');
});

test('status updates enforce assignment, authentication, and request validation', async () => {
  const fixture = await createBookingFixture('queue-transition-access');
  const other = await createBookingFixture('queue-transition-other');
  const appointment = await createAppointment(fixture);
  const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
  const id = checkedIn.body.data.id;
  assert.equal((await changeStatus(id, 'called', other.clinicianToken)).status, 403);
  assert.equal((await changeStatus(id, 'called', fixture.patientToken)).status, 403);
  assert.equal((await request(app).patch(`/api/v1/queue/${id}/status`).send({ status: 'called' })).status, 401);
  assert.equal((await changeStatus('bad-id', 'called', fixture.receptionistToken)).status, 400);
  assert.equal((await changeStatus(new mongoose.Types.ObjectId(), 'called', fixture.receptionistToken)).status, 404);
  for (const body of [{}, { status: 'invalid' }, { status: 'called', unknown: true }]) {
    const response = await request(app).patch(`/api/v1/queue/${id}/status`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`).send(body);
    assert.equal(response.status, 422);
  }
  assert.equal((await Queue.findById(id)).status, 'waiting');
});

test('patients cannot cancel checked-in visits or modify their ticket and reminders', async () => {
  const fixture = await createBookingFixture('queue-patient-cancel');
  const appointment = await createAppointment(fixture);
  const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
  const reminder = await Reminder.create({
    appointmentId: appointment._id,
    channel: 'in_app',
    scheduledFor: new Date(),
    createdBy: fixture.receptionistUser._id,
  });
  const response = await request(app)
    .patch(`/api/v1/appointments/${appointment._id}/cancel`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({});
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'INVALID_STATE_TRANSITION');
  assert.equal((await Appointment.findById(appointment._id)).status, 'checked_in');
  assert.equal((await Queue.findById(checkedIn.body.data.id)).status, 'waiting');
  assert.equal((await Reminder.findById(reminder._id)).status, 'pending');
});

test('parallel cancellation and completion have one winner and consistent records', async () => {
  const fixture = await createBookingFixture('queue-cancel-complete-race');

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slot = await createSlot({
      clinician: fixture.clinician,
      startAt: new Date(Date.now() + attempt * 60_000),
      status: 'booked',
    });
    const appointment = await createAppointment(fixture, { slotId: slot._id });
    await Slot.updateOne(
      { _id: slot._id },
      { $set: { activeAppointmentId: appointment._id } }
    );
    const checkedIn = await checkIn(appointment._id, fixture.receptionistToken);
    assert.equal(checkedIn.status, 201);
    const queueId = checkedIn.body.data.id;
    for (const status of ['called', 'in_consultation']) {
      assert.equal(
        (await changeStatus(queueId, status, fixture.clinicianToken)).status,
        200
      );
    }
    const reminders = await Reminder.create(
      ['pending', 'failed', 'sent'].map((status) => ({
        appointmentId: appointment._id,
        channel: 'in_app',
        scheduledFor: new Date(),
        status,
        createdBy: fixture.receptionistUser._id,
      }))
    );

    const [cancel, complete] = await Promise.all([
      request(app)
        .patch(`/api/v1/appointments/${appointment._id}/cancel`)
        .set('Authorization', `Bearer ${fixture.receptionistToken}`)
        .send({}),
      changeStatus(queueId, 'completed', fixture.clinicianToken),
    ]);
    assert.deepEqual([cancel.status, complete.status].sort(), [200, 409]);
    const [stored, ticket, storedSlot] = await Promise.all([
      Appointment.findById(appointment._id),
      Queue.findById(queueId),
      Slot.findById(slot._id),
    ]);
    const cancelled = cancel.status === 200;
    assert.equal(stored.status, cancelled ? 'cancelled' : 'completed');
    assert.equal(ticket.status, cancelled ? 'skipped' : 'completed');
    assert.equal(storedSlot.status, cancelled ? 'available' : 'booked');
    assert.equal(
      storedSlot.activeAppointmentId?.toString() || null,
      cancelled ? null : appointment._id.toString()
    );
    assert.equal(ticket.completedAt !== null, !cancelled);
    assert.equal(stored.statusHistory.filter(
      (entry) => ['cancelled', 'completed'].includes(entry.status)
    ).length, 1);
    for (const reminder of reminders) {
      const expectedStatus = cancelled && reminder.status !== 'sent'
        ? 'cancelled'
        : reminder.status;
      assert.equal((await Reminder.findById(reminder._id)).status, expectedStatus);
    }
  }
});
