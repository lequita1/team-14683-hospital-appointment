import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { Appointment } from '../src/models/Appointment.js';
import { Clinician } from '../src/models/Clinician.js';
import { Reminder } from '../src/models/Reminder.js';
import {
  createBookingFixture,
  createSlot,
  createUser,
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

async function bookAppointment(fixture, hoursAhead = 1) {
  const slot = await createSlot({
    clinician: fixture.clinician,
    startAt: new Date(Date.now() + hoursAhead * 60 * 60 * 1000),
  });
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

test('unauthenticated requests to GET, POST, and PATCH reminders return 401', async () => {
  const fixture = await createBookingFixture('rem-unauth');
  const appointment = await bookAppointment(fixture);
  const fakeReminderId = new mongoose.Types.ObjectId();

  const getRes = await request(app).get(
    `/api/v1/appointments/${appointment.id}/reminders`
  );
  assert.equal(getRes.status, 401);
  assert.equal(getRes.body.error.code, 'UNAUTHORIZED');

  const postRes = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .send({
      channel: 'email',
      scheduledFor: '2027-02-01T09:00:00.000Z',
    });
  assert.equal(postRes.status, 401);
  assert.equal(postRes.body.error.code, 'UNAUTHORIZED');

  const patchRes = await request(app)
    .patch(`/api/v1/reminders/${fakeReminderId}`)
    .send({ action: 'cancel' });
  assert.equal(patchRes.status, 401);
  assert.equal(patchRes.body.error.code, 'UNAUTHORIZED');
});

test('enforces RBAC and patient/clinician isolation across reminder endpoints', async () => {
  const fixture = await createBookingFixture('rem-rbac');
  const appointment = await bookAppointment(fixture);

  const created = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      channel: 'email',
      scheduledFor: '2027-02-01T09:00:00.000Z',
      note: 'Fictional arrival reminder',
    });
  assert.equal(created.status, 201);
  const reminderId = created.body.data.id;

  // Patient owner can GET own reminders, blocked on POST and PATCH
  const ownGet = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(ownGet.status, 200);
  assert.equal(ownGet.body.data.length, 1);

  const otherPatientGet = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.otherPatientToken}`);
  assert.equal(otherPatientGet.status, 403);
  assert.equal(otherPatientGet.body.error.code, 'FORBIDDEN');

  const patientPost = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({
      channel: 'sms',
      scheduledFor: '2027-02-01T10:00:00.000Z',
    });
  assert.equal(patientPost.status, 403);

  const patientPatch = await request(app)
    .patch(`/api/v1/reminders/${reminderId}`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({ action: 'cancel' });
  assert.equal(patientPatch.status, 403);

  // Assigned clinician can GET, blocked on POST and PATCH
  const clinicianGet = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`);
  assert.equal(clinicianGet.status, 200);
  assert.equal(clinicianGet.body.data.length, 1);

  const clinicianPost = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({
      channel: 'in_app',
      scheduledFor: '2027-02-01T10:00:00.000Z',
    });
  assert.equal(clinicianPost.status, 403);

  const clinicianPatch = await request(app)
    .patch(`/api/v1/reminders/${reminderId}`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({ action: 'send' });
  assert.equal(clinicianPatch.status, 403);

  // Unassigned clinician receives 403 on GET
  const otherClinicianUser = await createUser({
    suffix: 'rem-other-doc',
    role: 'clinician',
  });
  await Clinician.create({
    userId: otherClinicianUser._id,
    fullName: 'Dr. Other Reminder',
    specialty: 'Dermatology',
    department: 'Outpatient Clinic B',
    isActive: true,
  });
  const unassignedGet = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${tokenFor(otherClinicianUser)}`);
  assert.equal(unassignedGet.status, 403);
  assert.equal(unassignedGet.body.error.code, 'FORBIDDEN');
});

test('POST schedules pending and sendNow sandbox reminders, returns newest-first log, and syncs Appointment.reminder', async () => {
  const fixture = await createBookingFixture('rem-create');
  const appointment = await bookAppointment(fixture);

  const scheduledFor1 = '2027-02-10T08:00:00.000Z';
  const first = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      channel: 'email',
      scheduledFor: scheduledFor1,
      note: '24-hour check-in notice',
    });
  assert.equal(first.status, 201);
  assert.equal(first.body.data.status, 'pending');
  assert.equal(first.body.data.sentAt, null);
  assert.equal(first.body.data.attemptCount, 0);
  assert.equal(first.body.data.mode, 'sandbox');
  assert.equal(first.body.data.note, '24-hour check-in notice');
  assert.equal(first.body.data.createdBy, fixture.receptionistUser._id.toString());

  await new Promise((resolve) => setTimeout(resolve, 10));

  const scheduledFor2 = '2027-02-11T08:00:00.000Z';
  const second = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      channel: 'sms',
      scheduledFor: scheduledFor2,
      sendNow: true,
    });
  assert.equal(second.status, 201);
  assert.equal(second.body.data.status, 'sent');
  assert.ok(second.body.data.sentAt);
  assert.equal(second.body.data.attemptCount, 1);
  assert.equal(second.body.data.mode, 'sandbox');

  // Newest-first ordering on GET /appointments/:id/reminders
  const logRes = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`);
  assert.equal(logRes.status, 200);
  assert.deepEqual(
    logRes.body.data.map((r) => r.id),
    [second.body.data.id, first.body.data.id]
  );

  // Appointment.reminder synced to the latest reminder
  const apptRes = await request(app)
    .get(`/api/v1/appointments/${appointment.id}`)
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(apptRes.status, 200);
  assert.equal(apptRes.body.data.reminder.channel, 'sms');
  assert.equal(apptRes.body.data.reminder.status, 'sent');
  assert.equal(apptRes.body.data.reminder.scheduledFor, scheduledFor2);
  assert.ok(apptRes.body.data.reminder.sentAt);
});

test('PATCH /reminders/:id enforces state transitions and only syncs Appointment.reminder for latest reminder', async () => {
  const fixture = await createBookingFixture('rem-patch');
  const appointment = await bookAppointment(fixture);

  // Seed an older failed reminder directly in test DB
  const olderFailed = await Reminder.create({
    appointmentId: appointment.id,
    channel: 'sms',
    scheduledFor: new Date('2027-02-01T08:00:00.000Z'),
    status: 'failed',
    sentAt: null,
    attemptCount: 1,
    mode: 'sandbox',
    createdBy: fixture.receptionistUser._id,
  });

  await new Promise((resolve) => setTimeout(resolve, 10));

  const latestPending = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      channel: 'email',
      scheduledFor: '2027-02-02T08:00:00.000Z',
    });
  assert.equal(latestPending.status, 201);
  const latestId = latestPending.body.data.id;

  // Retry older failed reminder -> sent (attemptCount 2), must NOT overwrite Appointment.reminder
  const retriedOlder = await request(app)
    .patch(`/api/v1/reminders/${olderFailed._id}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({ action: 'retry' });
  assert.equal(retriedOlder.status, 200);
  assert.equal(retriedOlder.body.data.status, 'sent');
  assert.equal(retriedOlder.body.data.attemptCount, 2);
  assert.ok(retriedOlder.body.data.sentAt);

  const apptAfterOlder = await Appointment.findById(appointment.id).lean();
  assert.equal(apptAfterOlder.reminder.channel, 'email');
  assert.equal(apptAfterOlder.reminder.status, 'pending');

  // Edit latest pending reminder, then send it -> syncs Appointment.reminder
  const editedLatest = await request(app)
    .patch(`/api/v1/reminders/${latestId}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      channel: 'in_app',
      note: 'Updated channel before send',
    });
  assert.equal(editedLatest.status, 200);
  assert.equal(editedLatest.body.data.channel, 'in_app');
  assert.equal(editedLatest.body.data.note, 'Updated channel before send');

  // Invalid retry on pending reminder -> 409
  const badRetry = await request(app)
    .patch(`/api/v1/reminders/${latestId}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({ action: 'retry' });
  assert.equal(badRetry.status, 409);
  assert.equal(badRetry.body.error.code, 'INVALID_STATE_TRANSITION');

  const sentLatest = await request(app)
    .patch(`/api/v1/reminders/${latestId}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({ action: 'send' });
  assert.equal(sentLatest.status, 200);
  assert.equal(sentLatest.body.data.status, 'sent');
  assert.equal(sentLatest.body.data.attemptCount, 1);
  assert.ok(sentLatest.body.data.sentAt);

  const apptAfterLatest = await Appointment.findById(appointment.id).lean();
  assert.equal(apptAfterLatest.reminder.channel, 'in_app');
  assert.equal(apptAfterLatest.reminder.status, 'sent');

  // Invalid transitions on sent reminder -> 409
  for (const invalidPatch of [
    { action: 'send' },
    { action: 'cancel' },
    { channel: 'sms' },
  ]) {
    const res = await request(app)
      .patch(`/api/v1/reminders/${latestId}`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send(invalidPatch);
    assert.equal(res.status, 409, `Expected 409 for ${JSON.stringify(invalidPatch)}`);
    assert.equal(res.body.error.code, 'INVALID_STATE_TRANSITION');
  }

  // Cancel a pending reminder -> cancelled, and sending cancelled -> 409
  const another = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/reminders`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      channel: 'email',
      scheduledFor: '2027-02-03T08:00:00.000Z',
    });
  assert.equal(another.status, 201);

  const cancelled = await request(app)
    .patch(`/api/v1/reminders/${another.body.data.id}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({ action: 'cancel' });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.body.data.status, 'cancelled');

  const sendCancelled = await request(app)
    .patch(`/api/v1/reminders/${another.body.data.id}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({ action: 'send' });
  assert.equal(sendCancelled.status, 409);
  assert.equal(sendCancelled.body.error.code, 'INVALID_STATE_TRANSITION');
});

test('rejects creating reminders on cancelled or completed appointments', async () => {
  const fixture = await createBookingFixture('rem-terminal');
  const cancelledAppt = await bookAppointment(fixture, 1);
  const completedAppt = await bookAppointment(fixture, 2);

  const cancelRes = await request(app)
    .patch(`/api/v1/appointments/${cancelledAppt.id}/cancel`)
    .set('Authorization', `Bearer ${fixture.patientToken}`)
    .send({});
  assert.equal(cancelRes.status, 200);

  await Appointment.updateOne(
    { _id: completedAppt.id },
    { $set: { status: 'completed' } }
  );

  for (const apptId of [cancelledAppt.id, completedAppt.id]) {
    const res = await request(app)
      .post(`/api/v1/appointments/${apptId}/reminders`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send({
        channel: 'email',
        scheduledFor: '2027-02-05T08:00:00.000Z',
      });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'INVALID_STATE_TRANSITION');
  }
});

test('validates IDs, missing records, reminder payloads, and rejects spoofed fields', async () => {
  const fixture = await createBookingFixture('rem-validation');
  const appointment = await bookAppointment(fixture);
  const missingId = new mongoose.Types.ObjectId();

  // Malformed IDs -> 400 INVALID_ID
  for (const call of [
    request(app)
      .get('/api/v1/appointments/bad-id/reminders')
      .set('Authorization', `Bearer ${fixture.receptionistToken}`),
    request(app)
      .post('/api/v1/appointments/bad-id/reminders')
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send({ channel: 'email', scheduledFor: '2027-02-05T08:00:00.000Z' }),
    request(app)
      .patch('/api/v1/reminders/bad-id')
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send({ action: 'cancel' }),
  ]) {
    const res = await call;
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'INVALID_ID');
  }

  // Non-existent valid ObjectIds -> 404 NOT_FOUND
  for (const call of [
    request(app)
      .get(`/api/v1/appointments/${missingId}/reminders`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`),
    request(app)
      .post(`/api/v1/appointments/${missingId}/reminders`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send({ channel: 'email', scheduledFor: '2027-02-05T08:00:00.000Z' }),
    request(app)
      .patch(`/api/v1/reminders/${missingId}`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send({ action: 'cancel' }),
  ]) {
    const res = await call;
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  }

  // Invalid POST payloads -> 422 VALIDATION_ERROR
  for (const badBody of [
    { channel: 'pigeon', scheduledFor: '2027-02-05T08:00:00.000Z' },
    { channel: 'email', scheduledFor: '2027-02-30T08:00:00.000Z' },
    { channel: 'email', scheduledFor: 'not-a-date' },
    {
      channel: 'email',
      scheduledFor: '2027-02-05T08:00:00.000Z',
      note: 'x'.repeat(301),
    },
    {
      channel: 'email',
      scheduledFor: '2027-02-05T08:00:00.000Z',
      status: 'sent',
    },
    {
      channel: 'email',
      scheduledFor: '2027-02-05T08:00:00.000Z',
      mode: 'live',
    },
  ]) {
    const res = await request(app)
      .post(`/api/v1/appointments/${appointment.id}/reminders`)
      .set('Authorization', `Bearer ${fixture.receptionistToken}`)
      .send(badBody);
    assert.equal(res.status, 422, `Expected 422 for POST ${JSON.stringify(badBody)}`);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }

  // Empty PATCH payload -> 422 VALIDATION_ERROR
  const emptyPatch = await request(app)
    .patch(`/api/v1/reminders/${missingId}`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({});
  assert.equal(emptyPatch.status, 422);
  assert.equal(emptyPatch.body.error.code, 'VALIDATION_ERROR');
});
