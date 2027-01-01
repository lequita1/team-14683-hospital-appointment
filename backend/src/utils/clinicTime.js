const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MIN_UTC_OFFSET_MINUTES = -720;
const MAX_UTC_OFFSET_MINUTES = 840;

function validateOffsetMinutes(offsetMinutes) {
  if (
    !Number.isInteger(offsetMinutes) ||
    offsetMinutes < MIN_UTC_OFFSET_MINUTES ||
    offsetMinutes > MAX_UTC_OFFSET_MINUTES
  ) {
    throw new RangeError(
      `offsetMinutes must be an integer between ${MIN_UTC_OFFSET_MINUTES} and ${MAX_UTC_OFFSET_MINUTES}.`
    );
  }
}

export function toClinicDateKey(date, offsetMinutes) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new TypeError('date must be a valid Date.');
  }

  validateOffsetMinutes(offsetMinutes);
  const clinicDate = new Date(date.getTime() + offsetMinutes * 60_000);
  if (
    Number.isNaN(clinicDate.getTime()) ||
    clinicDate.getUTCFullYear() < 0 ||
    clinicDate.getUTCFullYear() > 9999
  ) {
    throw new RangeError('Clinic date must fit the YYYY-MM-DD format.');
  }

  return clinicDate.toISOString().slice(0, 10);
}

export function toUtc(dateKey, localTime, offsetMinutes) {
  const dateMatch = DATE_KEY_PATTERN.exec(dateKey);
  const timeMatch = LOCAL_TIME_PATTERN.exec(localTime);

  if (!dateMatch) {
    throw new TypeError('dateKey must be a valid YYYY-MM-DD date.');
  }

  if (!timeMatch) {
    throw new TypeError('localTime must be a valid 24-hour HH:mm time.');
  }

  validateOffsetMinutes(offsetMinutes);

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);
  const localDate = new Date(0);
  localDate.setUTCHours(hours, minutes, 0, 0);
  localDate.setUTCFullYear(year, month - 1, day);

  if (
    localDate.getUTCFullYear() !== year ||
    localDate.getUTCMonth() !== month - 1 ||
    localDate.getUTCDate() !== day
  ) {
    throw new TypeError('dateKey must be a valid calendar date.');
  }

  return new Date(localDate.getTime() - offsetMinutes * 60_000);
}
