import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { Appointment } from '../src/models/Appointment.js';
import { Clinician } from '../src/models/Clinician.js';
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

async function bookAppointment(fixture) {
  const slot = await createSlot({ clinician: fixture.clinician });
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

test('unauthenticated requests to GET and POST /notes return 401', async () => {
  const fixture = await createBookingFixture('notes-unauth');
  const appointment = await bookAppointment(fixture);

  const getRes = await request(app).get(
    `/api/v1/appointments/${appointment.id}/notes`
  );
  assert.equal(getRes.status, 401);
  assert.equal(getRes.body.error.code, 'UNAUTHORIZED');

  const postRes = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .send({
      visibility: 'staff_internal',
      content: 'Should not persist.',
    });
  assert.equal(postRes.status, 401);
  assert.equal(postRes.body.error.code, 'UNAUTHORIZED');
});

test('patients receive 403 on notes endpoints and never see notes in appointment reads', async () => {
  const fixture = await createBookingFixture('notes-patient');
  const appointment = await bookAppointment(fixture);

  // Staff adds both visibility levels
  const clinicianNote = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({
      visibility: 'clinician_only',
      content: 'Fictional clinician coordination note.',
    });
  assert.equal(clinicianNote.status, 201);

  const staffNote = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      visibility: 'staff_internal',
      content: 'Fictional front desk coordination note.',
    });
  assert.equal(staffNote.status, 201);

  for (const token of [fixture.patientToken, fixture.otherPatientToken]) {
    const getRes = await request(app)
      .get(`/api/v1/appointments/${appointment.id}/notes`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(getRes.status, 403);

    const postRes = await request(app)
      .post(`/api/v1/appointments/${appointment.id}/notes`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        visibility: 'staff_internal',
        content: 'Patient must not post notes.',
      });
    assert.equal(postRes.status, 403);
  }

  // Even a non-existent appointment returns 403 for patients (never leaks existence)
  const missingForPatient = await request(app)
    .get(`/api/v1/appointments/${new mongoose.Types.ObjectId()}/notes`)
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(missingForPatient.status, 403);

  // Patient appointment list and detail reads never expose notes key
  const listRes = await request(app)
    .get('/api/v1/appointments/me')
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(listRes.status, 200);
  assert.equal('notes' in listRes.body.data[0], false);

  const detailRes = await request(app)
    .get(`/api/v1/appointments/${appointment.id}`)
    .set('Authorization', `Bearer ${fixture.patientToken}`);
  assert.equal(detailRes.status, 200);
  assert.equal('notes' in detailRes.body.data, false);
});

test('unassigned clinician receives 403 on GET and POST /notes', async () => {
  const fixture = await createBookingFixture('notes-unassigned');
  const appointment = await bookAppointment(fixture);

  const otherClinicianUser = await createUser({
    suffix: 'other-clinician',
    role: 'clinician',
  });
  await Clinician.create({
    userId: otherClinicianUser._id,
    fullName: 'Dr. Other Clinician',
    specialty: 'Dermatology',
    department: 'Outpatient Clinic B',
    isActive: true,
  });
  const otherToken = tokenFor(otherClinicianUser);

  const getRes = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${otherToken}`);
  assert.equal(getRes.status, 403);
  assert.equal(getRes.body.error.code, 'FORBIDDEN');

  const postRes = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${otherToken}`)
    .send({
      visibility: 'clinician_only',
      content: 'Unassigned clinician must not post.',
    });
  assert.equal(postRes.status, 403);
  assert.equal(postRes.body.error.code, 'FORBIDDEN');
});

test('assigned clinician creates both note visibilities and reads them chronologically', async () => {
  const fixture = await createBookingFixture('notes-clinician');
  const appointment = await bookAppointment(fixture);

  const first = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({
      visibility: 'staff_internal',
      content: '  First coordination note  ',
    });
  assert.equal(first.status, 201);
  assert.equal(first.body.success, true);
  assert.equal(first.body.data.content, 'First coordination note');
  assert.equal(first.body.data.authorId, fixture.clinicianUser._id.toString());
  assert.equal(first.body.data.authorRole, 'clinician');
  assert.equal(first.body.data.visibility, 'staff_internal');
  assert.match(first.body.data.id, /^[0-9a-f]{24}$/i);

  // Brief spacing ensures distinct timestamps for chronological ordering check
  await new Promise((resolve) => setTimeout(resolve, 10));

  const second = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({
      visibility: 'clinician_only',
      content: 'Second clinician-only note',
    });
  assert.equal(second.status, 201);
  assert.notEqual(second.body.data.id, first.body.data.id);

  const readRes = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`);
  assert.equal(readRes.status, 200);
  assert.equal(readRes.body.data.length, 2);
  assert.deepEqual(
    readRes.body.data.map((note) => note.id),
    [first.body.data.id, second.body.data.id]
  );
  assert.deepEqual(
    readRes.body.data.map((note) => note.visibility),
    ['staff_internal', 'clinician_only']
  );
  assert.ok(
    new Date(readRes.body.data[0].createdAt).getTime() <=
      new Date(readRes.body.data[1].createdAt).getTime()
  );
});

test('receptionist sees only staff_internal notes and cannot create clinician_only notes', async () => {
  const fixture = await createBookingFixture('notes-receptionist');
  const appointment = await bookAppointment(fixture);

  const clinicianOnly = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({
      visibility: 'clinician_only',
      content: 'Hidden from receptionist.',
    });
  assert.equal(clinicianOnly.status, 201);

  const allowedPost = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      visibility: 'staff_internal',
      content: 'Visible to receptionist.',
    });
  assert.equal(allowedPost.status, 201);
  assert.equal(allowedPost.body.data.authorId, fixture.receptionistUser._id.toString());
  assert.equal(allowedPost.body.data.authorRole, 'receptionist');

  const blockedPost = await request(app)
    .post(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({
      visibility: 'clinician_only',
      content: 'Receptionist must not create clinician_only.',
    });
  assert.equal(blockedPost.status, 403);
  assert.equal(blockedPost.body.error.code, 'FORBIDDEN');

  const getRes = await request(app)
    .get(`/api/v1/appointments/${appointment.id}/notes`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.length, 1);
  assert.equal(getRes.body.data[0].id, allowedPost.body.data.id);
  assert.equal(getRes.body.data[0].visibility, 'staff_internal');

  // Verify blocked write did not persist to DB
  const stored = await Appointment.findById(appointment.id)
    .select('+notes')
    .lean();
  assert.equal(stored.notes.length, 2);
});

test('validates appointment IDs, missing appointments, body schema, and blocks authorRole spoofing', async () => {
  const fixture = await createBookingFixture('notes-validation');
  const appointment = await bookAppointment(fixture);

  const badIdGet = await request(app)
    .get('/api/v1/appointments/not-an-id/notes')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`);
  assert.equal(badIdGet.status, 400);
  assert.equal(badIdGet.body.error.code, 'INVALID_ID');

  const badIdPost = await request(app)
    .post('/api/v1/appointments/not-an-id/notes')
    .set('Authorization', `Bearer ${fixture.receptionistToken}`)
    .send({ visibility: 'staff_internal', content: 'Test' });
  assert.equal(badIdPost.status, 400);
  assert.equal(badIdPost.body.error.code, 'INVALID_ID');

  const missingId = new mongoose.Types.ObjectId();
  const missingGet = await request(app)
    .get(`/api/v1/appointments/${missingId}/notes`)
    .set('Authorization', `Bearer ${fixture.receptionistToken}`);
  assert.equal(missingGet.status, 404);
  assert.equal(missingGet.body.error.code, 'NOT_FOUND');

  const missingPost = await request(app)
    .post(`/api/v1/appointments/${missingId}/notes`)
    .set('Authorization', `Bearer ${fixture.clinicianToken}`)
    .send({ visibility: 'clinician_only', content: 'Missing appt' });
  assert.equal(missingPost.status, 404);
  assert.equal(missingPost.body.error.code, 'NOT_FOUND');

  for (const badBody of [
    { visibility: 'staff_internal', content: '   ' },
    { visibility: 'staff_internal', content: '' },
    { visibility: 'staff_internal', content: 'x'.repeat(1001) },
    { visibility: 'public', content: 'Invalid visibility' },
    {
      visibility: 'staff_internal',
      content: 'Spoof attempt',
      authorRole: 'clinician',
    },
  ]) {
    const res = await request(app)
      .post(`/api/v1/appointments/${appointment.id}/notes`)
      .set('Authorization', `Bearer ${fixture.clinicianToken}`)
      .send(badBody);
    assert.equal(res.status, 422, `Expected 422 for ${JSON.stringify(badBody)}`);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }
});
