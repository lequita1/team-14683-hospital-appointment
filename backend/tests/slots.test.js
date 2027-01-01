import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { Schedule } from '../src/models/Schedule.js';
import { Slot } from '../src/models/Slot.js';
import { generateSlots } from '../src/services/slotGeneration.service.js';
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

test('slot generation is idempotent and preserves booked slot state', async () => {
  const { clinician } = await createBookingFixture('generation');
  const from = '2035-01-01';
  const to = '2035-01-07';

  await Schedule.create({
    clinicianId: clinician._id,
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '10:05',
    slotDurationMinutes: 30,
  });

  const first = await generateSlots({ from, to });
  assert.equal(first.candidateCount, 2);
  assert.equal(first.insertedCount, 2);

  const firstSlot = await Slot.findOne({ clinicianId: clinician._id }).sort({
    startAt: 1,
  });
  await Slot.updateOne(
    { _id: firstSlot._id },
    { $set: { status: 'booked' }, $inc: { version: 1 } }
  );

  const second = await generateSlots({ from, to });
  assert.equal(second.insertedCount, 0);
  assert.equal(await Slot.countDocuments({ clinicianId: clinician._id }), 2);

  const preserved = await Slot.findById(firstSlot._id);
  assert.equal(preserved.status, 'booked');
  assert.equal(preserved.version, 1);
});

test('public slot listing exposes only future availability without operational IDs', async () => {
  const { clinician } = await createBookingFixture('listing');
  const now = Date.now();
  const futureStart = new Date(now + 2 * 60 * 60 * 1000);
  const pastStart = new Date(now - 2 * 60 * 60 * 1000);
  const schedule = await Schedule.create({
    clinicianId: clinician._id,
    dayOfWeek: futureStart.getUTCDay(),
    startTime: '00:00',
    endTime: '23:59',
    slotDurationMinutes: 30,
  });
  const [available] = await Slot.create([
    {
      clinicianId: clinician._id,
      scheduleId: schedule._id,
      startAt: futureStart,
      endAt: new Date(futureStart.getTime() + 30 * 60 * 1000),
    },
    {
      clinicianId: clinician._id,
      scheduleId: schedule._id,
      startAt: pastStart,
      endAt: new Date(pastStart.getTime() + 30 * 60 * 1000),
    },
  ]);

  await Slot.updateOne(
    { _id: available._id, status: 'available' },
    { $set: { status: 'blocked' } }
  );

  const response = await request(app)
    .get(`/api/v1/clinicians/${clinician._id}/slots`)
    .query({ status: 'booked' });

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, []);
  assert.equal('activeAppointmentId' in (response.body.data[0] || {}), false);
});
