import assert from 'node:assert/strict';
import { test } from 'node:test';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Queue } from '../src/models/Queue.js';
import { QueueCounter } from '../src/models/QueueCounter.js';
import { toClinicDateKey, toUtc } from '../src/utils/clinicTime.js';

test('clinic date conversion handles midnight, year rollover, and leap days', () => {
  assert.equal(toClinicDateKey(new Date('2026-12-31T16:00:00Z'), 480), '2027-01-01');
  assert.equal(toClinicDateKey(new Date('2027-01-01T04:59:59Z'), -300), '2026-12-31');
  assert.equal(toClinicDateKey(new Date('2028-02-28T16:00:00Z'), 480), '2028-02-29');
  assert.equal(toClinicDateKey(new Date('2027-01-01T00:00:00Z'), 0), '2027-01-01');
  assert.equal(toUtc('2027-01-01', '00:00', 480).toISOString(), '2026-12-31T16:00:00.000Z');
});

test('clinic date conversion rejects invalid dates and offsets', () => {
  assert.throws(() => toClinicDateKey(new Date('invalid'), 480), TypeError);
  assert.throws(() => toClinicDateKey('2027-01-01', 480), TypeError);
  for (const offset of [NaN, 480.5, -721, 841, '480']) {
    assert.throws(() => toClinicDateKey(new Date(), offset), RangeError);
  }
  assert.throws(
    () => toClinicDateKey(new Date('9999-12-31T23:00:00Z'), 480),
    RangeError
  );
});

test('queue entries validate required references, date format, and status', async () => {
  const entry = {
    appointmentId: new mongoose.Types.ObjectId(),
    clinicianId: new mongoose.Types.ObjectId(),
    queueDate: '2027-01-01',
    ticketNumber: 'A-001',
    checkedInAt: new Date(),
    handledBy: new mongoose.Types.ObjectId(),
  };
  await new Queue(entry).validate();
  await assert.rejects(new Queue({ ...entry, status: 'invalid' }).validate());
  await assert.rejects(new Queue({ ...entry, handledBy: undefined }).validate());
  await assert.rejects(new Queue({ ...entry, queueDate: '01/01/2027' }).validate());
});

test('daily counter rejects missing date keys and invalid sequence numbers', async () => {
  await new QueueCounter({ _id: '2027-01-01', seq: 0 }).validate();
  await new QueueCounter({ _id: '2027-01-01', seq: 1000 }).validate();
  await assert.rejects(new QueueCounter({ seq: 0 }).validate());
  await assert.rejects(new QueueCounter({ _id: 'today', seq: 0 }).validate());
  for (const seq of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(new QueueCounter({ _id: '2027-01-01', seq }).validate());
  }
});

test('queue indexes prevent duplicate appointment tickets and daily ticket numbers', async () => {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  try {
    await mongoose.connect(replSet.getUri());
    await Queue.init();
    const entry = {
      appointmentId: new mongoose.Types.ObjectId(),
      clinicianId: new mongoose.Types.ObjectId(),
      queueDate: '2027-01-01',
      ticketNumber: 'A-001',
      checkedInAt: new Date(),
      handledBy: new mongoose.Types.ObjectId(),
    };
    await Queue.create(entry);
    await assert.rejects(
      Queue.create({ ...entry, ticketNumber: 'A-002' }),
      (error) => error.code === 11000 && error.keyPattern.appointmentId === 1
    );
    await assert.rejects(
      Queue.create({ ...entry, appointmentId: new mongoose.Types.ObjectId() }),
      (error) => error.code === 11000 && error.keyPattern.ticketNumber === 1
    );
    await Queue.create({
      ...entry,
      appointmentId: new mongoose.Types.ObjectId(),
      queueDate: '2027-01-02',
    });
  } finally {
    await mongoose.disconnect();
    await replSet.stop();
  }
});
