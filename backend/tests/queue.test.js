import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { Appointment } from '../src/models/Appointment.js';
import { Queue } from '../src/models/Queue.js';
import { QueueCounter } from '../src/models/QueueCounter.js';
import {
  createBookingFixture,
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
