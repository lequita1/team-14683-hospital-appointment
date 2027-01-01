import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Appointment } from '../../src/models/Appointment.js';
import { Clinician } from '../../src/models/Clinician.js';
import { Patient } from '../../src/models/Patient.js';
import { Schedule } from '../../src/models/Schedule.js';
import { Slot } from '../../src/models/Slot.js';
import { User } from '../../src/models/User.js';
import { Queue } from '../../src/models/Queue.js';
import { QueueCounter } from '../../src/models/QueueCounter.js';
import { Reminder } from '../../src/models/Reminder.js';

const TEST_JWT_SECRET = 'integration-test-secret-at-least-32-chars';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.JWT_EXPIRES_IN = '1h';
process.env.CLINIC_UTC_OFFSET_MINUTES = '480';

let replSet;
let app;

export async function setupTestDatabase() {
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  process.env.MONGODB_URI = replSet.getUri();

  await mongoose.connect(process.env.MONGODB_URI);
  await Promise.all([
    User.init(),
    Patient.init(),
    Clinician.init(),
    Schedule.init(),
    Slot.init(),
    Appointment.init(),
    Queue.init(),
    QueueCounter.init(),
    Reminder.init(),
  ]);

  ({ default: app } = await import('../../src/app.js'));
  return app;
}

export async function teardownTestDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }

  if (replSet) {
    await replSet.stop();
  }
}

export async function resetDatabase() {
  await Promise.all(
    [Queue, QueueCounter, Reminder, Appointment, Slot, Schedule, Patient, Clinician, User].map((model) =>
      model.deleteMany({})
    )
  );
}

export function tokenFor(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, TEST_JWT_SECRET, {
    expiresIn: '1h',
  });
}

export async function createUser({
  suffix,
  role = 'patient',
  isActive = true,
}) {
  return User.create({
    fullName: `Fictional ${role} ${suffix}`,
    email: `${role}.${suffix}@example.test`,
    passwordHash: await bcrypt.hash('FixturePassword123!', 4),
    role,
    isActive,
  });
}

export async function createBookingFixture(suffix = 'one') {
  const patientUser = await createUser({ suffix: `a-${suffix}` });
  const otherPatientUser = await createUser({ suffix: `b-${suffix}` });
  const clinicianUser = await createUser({
    suffix: `c-${suffix}`,
    role: 'clinician',
  });
  const receptionistUser = await createUser({
    suffix: `r-${suffix}`,
    role: 'receptionist',
  });

  const [patient, otherPatient, clinician] = await Promise.all([
    Patient.create({
      userId: patientUser._id,
      fullName: patientUser.fullName,
      email: patientUser.email,
      isFictionalData: true,
    }),
    Patient.create({
      userId: otherPatientUser._id,
      fullName: otherPatientUser.fullName,
      email: otherPatientUser.email,
      isFictionalData: true,
    }),
    Clinician.create({
      userId: clinicianUser._id,
      fullName: clinicianUser.fullName,
      specialty: 'Family Medicine',
      department: 'Outpatient Clinic A',
      isActive: true,
    }),
  ]);

  return {
    patientUser,
    otherPatientUser,
    clinicianUser,
    receptionistUser,
    patient,
    otherPatient,
    clinician,
    patientToken: tokenFor(patientUser),
    otherPatientToken: tokenFor(otherPatientUser),
    clinicianToken: tokenFor(clinicianUser),
    receptionistToken: tokenFor(receptionistUser),
  };
}

export async function createSlot({
  clinician,
  startAt = new Date(Date.now() + 60 * 60 * 1000),
  status = 'available',
  activeAppointmentId = null,
}) {
  const schedule = await Schedule.create({
    clinicianId: clinician._id,
    dayOfWeek: startAt.getUTCDay(),
    startTime: '00:00',
    endTime: '23:59',
    slotDurationMinutes: 30,
  });

  return Slot.create({
    clinicianId: clinician._id,
    scheduleId: schedule._id,
    startAt,
    endAt: new Date(startAt.getTime() + 30 * 60 * 1000),
    status,
    activeAppointmentId,
  });
}

export function getApp() {
  if (!app) {
    throw new Error('Test app has not been initialized.');
  }

  return app;
}
