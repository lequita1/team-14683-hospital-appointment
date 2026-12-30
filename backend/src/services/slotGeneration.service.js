import { env } from '../config/env.js';
import { Schedule } from '../models/Schedule.js';
import { Slot } from '../models/Slot.js';
import { toUtc } from '../utils/clinicTime.js';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function assertDateKey(dateKey, fieldName) {
  if (typeof dateKey !== 'string' || !DATE_KEY_PATTERN.test(dateKey)) {
    throw new TypeError(`${fieldName} must be a valid YYYY-MM-DD date or a Date.`);
  }

  toUtc(dateKey, '00:00', 0);
  return dateKey;
}

function normalizeDateKey(value, fieldName, offsetMinutes) {
  if (typeof value === 'string') {
    return assertDateKey(value, fieldName);
  }

  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new TypeError(`${fieldName} must be a valid YYYY-MM-DD date or a Date.`);
  }

  const clinicDate = new Date(value.getTime() + offsetMinutes * 60_000);
  const dateKey = [
    clinicDate.getUTCFullYear().toString().padStart(4, '0'),
    (clinicDate.getUTCMonth() + 1).toString().padStart(2, '0'),
    clinicDate.getUTCDate().toString().padStart(2, '0'),
  ].join('-');

  return assertDateKey(dateKey, fieldName);
}

function dateKeyToUtcDate(dateKey) {
  return toUtc(dateKey, '00:00', 0);
}

function dateKeyFromUtcDate(value) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new TypeError('Schedule effective dates must be valid Date values.');
  }

  const dateKey = [
    value.getUTCFullYear().toString().padStart(4, '0'),
    (value.getUTCMonth() + 1).toString().padStart(2, '0'),
    value.getUTCDate().toString().padStart(2, '0'),
  ].join('-');

  return assertDateKey(dateKey, 'Schedule effective date');
}

function formatLocalTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

function localTimeToMinutes(localTime) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(localTime);
  if (!match) {
    throw new TypeError(`Invalid schedule time "${localTime}".`);
  }

  return Number(match[1]) * 60 + Number(match[2]);
}

function scheduleAppliesOnDate(schedule, dateKey, dayOfWeek) {
  const hasEffectiveFrom = schedule.effectiveFrom != null;
  const hasEffectiveTo = schedule.effectiveTo != null;

  if (hasEffectiveFrom !== hasEffectiveTo) {
    throw new TypeError(`Schedule ${schedule._id} has an incomplete effective date range.`);
  }

  if (schedule.dayOfWeek == null && !hasEffectiveFrom) {
    throw new TypeError(`Schedule ${schedule._id} needs a day of week or effective date range.`);
  }

  if (schedule.dayOfWeek != null && schedule.dayOfWeek !== dayOfWeek) {
    return false;
  }

  if (hasEffectiveFrom) {
    const effectiveFrom = dateKeyFromUtcDate(schedule.effectiveFrom);
    const effectiveTo = dateKeyFromUtcDate(schedule.effectiveTo);

    if (effectiveFrom > effectiveTo) {
      throw new TypeError(`Schedule ${schedule._id} has a reversed effective date range.`);
    }

    if (dateKey < effectiveFrom || dateKey > effectiveTo) {
      return false;
    }
  }

  return true;
}

function buildCandidates(schedules, fromDateKey, toDateKey, offsetMinutes) {
  const candidates = [];
  const currentDate = dateKeyToUtcDate(fromDateKey);
  const lastDate = dateKeyToUtcDate(toDateKey);

  for (
    ;
    currentDate <= lastDate;
    currentDate.setUTCDate(currentDate.getUTCDate() + 1)
  ) {
    const dateKey = [
      currentDate.getUTCFullYear().toString().padStart(4, '0'),
      (currentDate.getUTCMonth() + 1).toString().padStart(2, '0'),
      currentDate.getUTCDate().toString().padStart(2, '0'),
    ].join('-');

    for (const schedule of schedules) {
      if (!scheduleAppliesOnDate(schedule, dateKey, currentDate.getUTCDay())) {
        continue;
      }

      const startMinute = localTimeToMinutes(schedule.startTime);
      const endMinute = localTimeToMinutes(schedule.endTime);
      const duration = schedule.slotDurationMinutes;

      if (!Number.isInteger(duration) || duration < 10 || duration > 120) {
        throw new TypeError(`Schedule ${schedule._id} has an invalid slot duration.`);
      }

      for (
        let minute = startMinute;
        minute + duration <= endMinute;
        minute += duration
      ) {
        candidates.push({
          clinicianId: schedule.clinicianId,
          scheduleId: schedule._id,
          startAt: toUtc(dateKey, formatLocalTime(minute), offsetMinutes),
          endAt: toUtc(dateKey, formatLocalTime(minute + duration), offsetMinutes),
        });
      }
    }
  }

  return candidates.sort((left, right) => {
    const clinicianOrder = left.clinicianId
      .toString()
      .localeCompare(right.clinicianId.toString());

    return (
      clinicianOrder ||
      left.startAt.getTime() - right.startAt.getTime() ||
      left.scheduleId.toString().localeCompare(right.scheduleId.toString())
    );
  });
}

function indexExistingIntervals(existingSlots) {
  const intervalsByClinician = new Map();

  for (const slot of existingSlots) {
    const clinicianId = slot.clinicianId.toString();
    const intervals = intervalsByClinician.get(clinicianId) || [];
    intervals.push({
      startAt: slot.startAt.getTime(),
      endAt: slot.endAt.getTime(),
    });
    intervalsByClinician.set(clinicianId, intervals);
  }

  for (const [clinicianId, intervals] of intervalsByClinician) {
    intervals.sort((left, right) => left.startAt - right.startAt);
    let maxEndAt = Number.NEGATIVE_INFINITY;
    const prefixMaxEndAt = intervals.map((interval) => {
      maxEndAt = Math.max(maxEndAt, interval.endAt);
      return maxEndAt;
    });

    intervalsByClinician.set(clinicianId, { intervals, prefixMaxEndAt });
  }

  return intervalsByClinician;
}

function overlapsExistingInterval(intervalIndex, startAt, endAt) {
  if (!intervalIndex) {
    return false;
  }

  let low = 0;
  let high = intervalIndex.intervals.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (intervalIndex.intervals[middle].startAt < endAt) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low > 0 && intervalIndex.prefixMaxEndAt[low - 1] > startAt;
}

export async function generateSlots({ from, to }) {
  const offsetMinutes = env.CLINIC_UTC_OFFSET_MINUTES;
  const fromDateKey = normalizeDateKey(from, 'from', offsetMinutes);
  const toDateKey = normalizeDateKey(to, 'to', offsetMinutes);

  if (toDateKey < fromDateKey) {
    throw new RangeError('to must be on or after from.');
  }

  const schedules = await Schedule.find({ isActive: true }).sort({ _id: 1 }).lean();
  const candidates = buildCandidates(schedules, fromDateKey, toDateKey, offsetMinutes);

  if (candidates.length === 0) {
    return { candidateCount: 0, insertedCount: 0, skippedOverlapCount: 0 };
  }

  const clinicianIds = [...new Map(
    candidates.map((candidate) => [
      candidate.clinicianId.toString(),
      candidate.clinicianId,
    ])
  ).values()];
  const minStartAt = candidates.reduce(
    (earliest, candidate) => (candidate.startAt < earliest ? candidate.startAt : earliest),
    candidates[0].startAt
  );
  const maxEndAt = candidates.reduce(
    (latest, candidate) => (candidate.endAt > latest ? candidate.endAt : latest),
    candidates[0].endAt
  );
  const existingSlots = await Slot.find({
    clinicianId: { $in: clinicianIds },
    startAt: { $lt: maxEndAt },
    endAt: { $gt: minStartAt },
  })
    .select('clinicianId startAt endAt')
    .lean();
  const existingIntervals = indexExistingIntervals(existingSlots);
  const acceptedEndAtByClinician = new Map();
  const operations = [];
  let skippedOverlapCount = 0;
  const insertedAt = new Date();

  for (const candidate of candidates) {
    const clinicianId = candidate.clinicianId.toString();
    const startAt = candidate.startAt.getTime();
    const endAt = candidate.endAt.getTime();
    const acceptedEndAt = acceptedEndAtByClinician.get(clinicianId);

    if (
      overlapsExistingInterval(
        existingIntervals.get(clinicianId),
        startAt,
        endAt
      ) ||
      (acceptedEndAt != null && acceptedEndAt > startAt)
    ) {
      skippedOverlapCount += 1;
      continue;
    }

    acceptedEndAtByClinician.set(
      clinicianId,
      acceptedEndAt == null ? endAt : Math.max(acceptedEndAt, endAt)
    );
    operations.push({
      updateOne: {
        filter: {
          clinicianId: candidate.clinicianId,
          startAt: candidate.startAt,
        },
        update: {
          $setOnInsert: {
            ...candidate,
            status: 'available',
            activeAppointmentId: null,
            version: 0,
            createdAt: insertedAt,
            updatedAt: insertedAt,
          },
        },
        upsert: true,
      },
    });
  }

  if (operations.length === 0) {
    return {
      candidateCount: candidates.length,
      insertedCount: 0,
      skippedOverlapCount,
    };
  }

  const result = await Slot.bulkWrite(operations, {
    ordered: false,
    timestamps: false,
  });

  return {
    candidateCount: candidates.length,
    insertedCount: result.upsertedCount,
    skippedOverlapCount,
  };
}
