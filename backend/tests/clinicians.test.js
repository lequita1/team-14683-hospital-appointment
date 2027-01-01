import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { Clinician } from '../src/models/Clinician.js';
import {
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

async function createClinicianRecord({
  suffix,
  fullName,
  specialty,
  department,
  bio,
  isActive = true,
}) {
  const user = await createUser({ suffix: `doc-${suffix}`, role: 'clinician' });
  const clinician = await Clinician.create({
    userId: user._id,
    fullName,
    specialty,
    department,
    ...(bio !== undefined ? { bio } : {}),
    isActive,
  });
  return { user, clinician };
}

test('GET /api/v1/clinicians returns deterministic sorted active clinicians and contract meta', async () => {
  await createClinicianRecord({
    suffix: '3',
    fullName: 'Dr. Zoe Carter',
    specialty: 'Pediatrics',
    department: 'Outpatient Clinic B',
    bio: 'Coordinates pediatric check-in visits.',
  });
  await createClinicianRecord({
    suffix: '1',
    fullName: 'Dr. Avery Bennett',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
  });
  await createClinicianRecord({
    suffix: '2',
    fullName: 'Dr. Marcus Chen',
    specialty: 'Cardiology',
    department: 'Heart & Vascular Wing',
  });

  const page1 = await request(app)
    .get('/api/v1/clinicians')
    .query({ page: 1, limit: 2 });
  assert.equal(page1.status, 200);
  assert.equal(page1.body.success, true);
  assert.deepEqual(page1.body.meta, {
    page: 1,
    limit: 2,
    total: 3,
    totalPages: 2,
  });
  assert.deepEqual(
    page1.body.data.map((c) => c.fullName),
    ['Dr. Avery Bennett', 'Dr. Marcus Chen']
  );

  // Public serialization must omit internal/private fields
  assert.equal('userId' in page1.body.data[0], false);
  assert.equal('email' in page1.body.data[0], false);
  assert.equal('passwordHash' in page1.body.data[0], false);

  const page2 = await request(app)
    .get('/api/v1/clinicians')
    .query({ page: 2, limit: 2 });
  assert.equal(page2.status, 200);
  assert.deepEqual(
    page2.body.data.map((c) => c.fullName),
    ['Dr. Zoe Carter']
  );
  assert.equal(page2.body.data[0].bio, 'Coordinates pediatric check-in visits.');
});

test('search matches name, specialty, and department case-insensitively and escapes regex metacharacters', async () => {
  await createClinicianRecord({
    suffix: 'a',
    fullName: 'Dr. Avery Bennett',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
  });
  await createClinicianRecord({
    suffix: 'b',
    fullName: 'Dr. Riley Patel',
    specialty: 'Cardiology',
    department: 'Heart & Vascular Wing',
  });
  await createClinicianRecord({
    suffix: 'c',
    fullName: 'Dr. Sam [Test] (Demo)',
    specialty: 'Dermatology',
    department: 'Suite C+D',
  });

  const byName = await request(app)
    .get('/api/v1/clinicians')
    .query({ search: 'patel' });
  assert.equal(byName.status, 200);
  assert.equal(byName.body.data.length, 1);
  assert.equal(byName.body.data[0].fullName, 'Dr. Riley Patel');

  const bySpecialty = await request(app)
    .get('/api/v1/clinicians')
    .query({ search: 'FAMILY' });
  assert.equal(bySpecialty.status, 200);
  assert.equal(bySpecialty.body.data.length, 1);
  assert.equal(bySpecialty.body.data[0].specialty, 'Family Medicine');

  const byDept = await request(app)
    .get('/api/v1/clinicians')
    .query({ search: 'vascular' });
  assert.equal(byDept.status, 200);
  assert.equal(byDept.body.data.length, 1);
  assert.equal(byDept.body.data[0].fullName, 'Dr. Riley Patel');

  // Regex metacharacters must never trigger 500 or act as wildcards
  const wildcard = await request(app)
    .get('/api/v1/clinicians')
    .query({ search: '.*' });
  assert.equal(wildcard.status, 200);
  assert.deepEqual(wildcard.body.data, []);

  for (const raw of ['[', '(', 'C+D', '[Test]']) {
    const res = await request(app)
      .get('/api/v1/clinicians')
      .query({ search: raw });
    assert.equal(res.status, 200);
    if (raw === 'C+D' || raw === '[Test]') {
      assert.equal(res.body.data.length, 1);
      assert.equal(res.body.data[0].fullName, 'Dr. Sam [Test] (Demo)');
    }
  }
});

test('specialty and department filters work and empty results return valid meta', async () => {
  await createClinicianRecord({
    suffix: '1',
    fullName: 'Dr. Avery Bennett',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
  });
  await createClinicianRecord({
    suffix: '2',
    fullName: 'Dr. Morgan Chen',
    specialty: 'Dermatology',
    department: 'Outpatient Clinic A',
  });
  await createClinicianRecord({
    suffix: '3',
    fullName: 'Dr. Riley Patel',
    specialty: 'Cardiology',
    department: 'Outpatient Clinic B',
  });

  const bySpecialty = await request(app)
    .get('/api/v1/clinicians')
    .query({ specialty: 'dermatology' });
  assert.equal(bySpecialty.status, 200);
  assert.equal(bySpecialty.body.data.length, 1);
  assert.equal(bySpecialty.body.data[0].fullName, 'Dr. Morgan Chen');

  const byDepartment = await request(app)
    .get('/api/v1/clinicians')
    .query({ department: 'Outpatient Clinic A' });
  assert.equal(byDepartment.status, 200);
  assert.equal(byDepartment.body.meta.total, 2);

  const empty = await request(app)
    .get('/api/v1/clinicians')
    .query({ specialty: 'Nonexistent Specialty' });
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data, []);
  assert.deepEqual(empty.body.meta, {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });
});

test('validates pagination bounds, out-of-range pages, and unknown query params', async () => {
  await createClinicianRecord({
    suffix: '1',
    fullName: 'Dr. Avery Bennett',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
  });

  const outOfRange = await request(app)
    .get('/api/v1/clinicians')
    .query({ page: 5, limit: 10 });
  assert.equal(outOfRange.status, 200);
  assert.deepEqual(outOfRange.body.data, []);
  assert.deepEqual(outOfRange.body.meta, {
    page: 5,
    limit: 10,
    total: 1,
    totalPages: 1,
  });

  for (const invalidQuery of [
    { page: 0 },
    { page: -1 },
    { page: 'abc' },
    { limit: 0 },
    { limit: 101 },
    { limit: 1.5 },
    { active: 'maybe' },
    { unexpectedParam: 'x' },
    { search: 'a'.repeat(101) },
  ]) {
    const res = await request(app)
      .get('/api/v1/clinicians')
      .query(invalidQuery);
    assert.equal(res.status, 422, `Expected 422 for ${JSON.stringify(invalidQuery)}`);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  }
});

test('inactive clinicians are excluded from public directory, detail, and specialties', async () => {
  const { clinician: active } = await createClinicianRecord({
    suffix: 'active',
    fullName: 'Dr. Active One',
    specialty: 'Cardiology',
    department: 'Outpatient Clinic A',
    isActive: true,
  });
  const { clinician: inactive } = await createClinicianRecord({
    suffix: 'inactive',
    fullName: 'Dr. Inactive One',
    specialty: 'Oncology',
    department: 'Outpatient Clinic C',
    isActive: false,
  });

  const publicList = await request(app)
    .get('/api/v1/clinicians')
    .query({ active: 'false' });
  assert.equal(publicList.status, 200);
  assert.equal(publicList.body.data.length, 1);
  assert.equal(publicList.body.data[0].id, active._id.toString());

  const patientUser = await createUser({ suffix: 'pat', role: 'patient' });
  const patientList = await request(app)
    .get('/api/v1/clinicians')
    .set('Authorization', `Bearer ${tokenFor(patientUser)}`)
    .query({ active: 'false' });
  assert.equal(patientList.status, 200);
  assert.equal(patientList.body.data.length, 1);
  assert.equal(patientList.body.data[0].id, active._id.toString());

  // Staff may explicitly query inactive clinicians
  const receptionist = await createUser({ suffix: 'rec', role: 'receptionist' });
  const staffList = await request(app)
    .get('/api/v1/clinicians')
    .set('Authorization', `Bearer ${tokenFor(receptionist)}`)
    .query({ active: 'false' });
  assert.equal(staffList.status, 200);
  assert.equal(staffList.body.data.length, 1);
  assert.equal(staffList.body.data[0].id, inactive._id.toString());

  // Detail endpoint returns 404 for inactive clinician
  const inactiveDetail = await request(app).get(
    `/api/v1/clinicians/${inactive._id}`
  );
  assert.equal(inactiveDetail.status, 404);
  assert.equal(inactiveDetail.body.error.code, 'NOT_FOUND');

  // Specialties endpoint excludes specialties only on inactive clinicians
  const specialties = await request(app).get('/api/v1/specialties');
  assert.equal(specialties.status, 200);
  assert.deepEqual(specialties.body.data, ['Cardiology']);
});

test('GET /api/v1/clinicians/:id validates IDs and returns expected public profile', async () => {
  const { clinician } = await createClinicianRecord({
    suffix: 'detail',
    fullName: 'Dr. Elena Vance',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
    bio: 'Coordinates primary preventive visits.',
  });

  const ok = await request(app).get(`/api/v1/clinicians/${clinician._id}`);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.body, {
    success: true,
    data: {
      id: clinician._id.toString(),
      fullName: 'Dr. Elena Vance',
      specialty: 'Family Medicine',
      department: 'Outpatient Clinic A',
      bio: 'Coordinates primary preventive visits.',
      isActive: true,
    },
  });

  const missing = await request(app).get(
    `/api/v1/clinicians/${new mongoose.Types.ObjectId()}`
  );
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'NOT_FOUND');

  const malformed = await request(app).get('/api/v1/clinicians/not-an-id');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, 'INVALID_ID');
});

test('GET /api/v1/specialties returns sorted distinct active specialties', async () => {
  await createClinicianRecord({
    suffix: '1',
    fullName: 'Dr. One',
    specialty: 'Pediatrics',
    department: 'A',
  });
  await createClinicianRecord({
    suffix: '2',
    fullName: 'Dr. Two',
    specialty: 'Cardiology',
    department: 'A',
  });
  await createClinicianRecord({
    suffix: '3',
    fullName: 'Dr. Three',
    specialty: 'Pediatrics',
    department: 'B',
  });
  await createClinicianRecord({
    suffix: '4',
    fullName: 'Dr. Four',
    specialty: 'Dermatology',
    department: 'B',
  });

  const res = await request(app).get('/api/v1/specialties');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    success: true,
    data: ['Cardiology', 'Dermatology', 'Pediatrics'],
  });
});

test('GET /api/v1/clinicians/:id/slots continues working alongside directory routes', async () => {
  const { clinician } = await createClinicianRecord({
    suffix: 'slots',
    fullName: 'Dr. Slots Check',
    specialty: 'Orthopedics',
    department: 'Mobility Clinic',
  });
  const slot = await createSlot({
    clinician,
    startAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
  });

  const res = await request(app).get(
    `/api/v1/clinicians/${clinician._id}/slots`
  );
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 1);
  assert.equal(res.body.data[0].id, slot._id.toString());
  assert.equal('activeAppointmentId' in res.body.data[0], false);
});
