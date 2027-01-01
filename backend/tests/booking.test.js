import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { Appointment } from '../src/models/Appointment.js';
import { Slot } from '../src/models/Slot.js';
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

test('only one of ten concurrent requests can book a slot', async () => {
  const fixture = await createBookingFixture('concurrent');
  const slot = await createSlot({ clinician: fixture.clinician });

  const responses = await Promise.all(
    Array.from({ length: 10 }, () =>
      request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${fixture.patientToken}`)
        .send({
          clinicianId: fixture.clinician._id.toString(),
          slotId: slot._id.toString(),
          reasonForVisit: 'Fictional routine visit',
        })
    )
  );

  assert.equal(responses.filter((response) => response.status === 201).length, 1);
  assert.equal(responses.filter((response) => response.status === 409).length, 9);
  assert.equal(await Appointment.countDocuments({ slotId: slot._id }), 1);

  const claimed = await Slot.findById(slot._id);
  assert.equal(claimed.status, 'booked');
  assert.equal(claimed.version, 1);
});

test('patient identity is server-derived and patient responses never include notes', async () => {
  const fixture = await createBookingFixture('identity');
  const slot = await createSlot({ clinician: fixture.clinician });

  const booking = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({
      clinicianId: fixture.clinician._id.toString(),
      slotId: slot._id.toString(),
      patientId: fixture.otherPatient._id.toString(),
    });

  assert.equal(booking.status, 201);
  assert.equal(booking.body.data.patientId, fixture.patient._id.toString());
  assert.equal('notes' in booking.body.data, false);

  await Appointment.updateOne(
    { _id: booking.body.data.id },
    {
      $push: {
        notes: {
          authorId: fixture.clinicianUser._id,
          authorRole: 'clinician',
          visibility: 'clinician_only',
          content: 'Private fictional note',
          createdAt: new Date(),
        },
      },
    }
  );

  const list = await request(app)
    .get('/api/v1/appointments/me')
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(list.status, 200);
  assert.equal('notes' in list.body.data[0], false);

  const detail = await request(app)
    .get(`/api/v1/appointments/${booking.body.data.id}`)
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(detail.status, 200);
  assert.equal('notes' in detail.body.data, false);
});

test('past or blocked slots return 409 and invalid requests use contract errors', async () => {
  const fixture = await createBookingFixture('invalid');
  const pastSlot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() - 60 * 1000),
  });
  const blockedSlot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
    status: 'blocked',
  });

  for (const slot of [pastSlot, blockedSlot]) {
    const response = await request(app)
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${fixture.patientToken}`)
      .send({
        clinicianId: fixture.clinician._id.toString(),
        slotId: slot._id.toString(),
      });
    assert.equal(response.status, 409);
    assert.equal(response.body.error.code, 'SLOT_ALREADY_BOOKED');
  }

  const badId = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({ clinicianId: 'bad-id', slotId: blockedSlot._id.toString() });
  assert.equal(badId.status, 400);
  assert.equal(badId.body.error.code, 'INVALID_ID');

  const missingField = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({ clinicianId: fixture.clinician._id.toString() });
  assert.equal(missingField.status, 422);
  assert.ok(Array.isArray(missingField.body.error.details));

  const noToken = await request(app).post('/api/v1/appointments').send({});
  assert.equal(noToken.status, 401);

  const wrongRole = await request(app)
    .post('/api/v1/appointments')
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({});
  assert.equal(wrongRole.status, 403);
});
