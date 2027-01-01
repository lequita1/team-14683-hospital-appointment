import { Clinician } from '../models/Clinician.js';
import { AppError } from '../utils/apiResponse.js';

const PUBLIC_CLINICIAN_FIELDS = '_id fullName specialty department bio isActive';

/**
 * Escape all regex metacharacters so user input is matched literally.
 * Prevents ReDoS and unintended regex/operator behavior in MongoDB queries.
 */
export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isStaff(user) {
  return user?.role === 'receptionist' || user?.role === 'clinician';
}

export async function listClinicians({ query, user }) {
  const filter = {};

  // Public and patient callers can only browse active clinicians.
  // Staff callers may explicitly filter inactive clinicians with ?active=false.
  if (isStaff(user) && query.active !== undefined) {
    filter.isActive = query.active;
  } else {
    filter.isActive = true;
  }

  if (query.specialty) {
    filter.specialty = {
      $regex: `^${escapeRegex(query.specialty)}$`,
      $options: 'i',
    };
  }

  if (query.department) {
    filter.department = {
      $regex: `^${escapeRegex(query.department)}$`,
      $options: 'i',
    };
  }

  if (query.search) {
    const pattern = escapeRegex(query.search);
    filter.$or = [
      { fullName: { $regex: pattern, $options: 'i' } },
      { specialty: { $regex: pattern, $options: 'i' } },
      { department: { $regex: pattern, $options: 'i' } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [clinicians, total] = await Promise.all([
    Clinician.find(filter)
      .select(PUBLIC_CLINICIAN_FIELDS)
      .sort({ fullName: 1, _id: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Clinician.countDocuments(filter),
  ]);

  return {
    clinicians,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getClinicianById({ clinicianId }) {
  const clinician = await Clinician.findOne({
    _id: clinicianId,
    isActive: true,
  })
    .select(PUBLIC_CLINICIAN_FIELDS)
    .lean();

  if (!clinician) {
    throw new AppError(404, 'NOT_FOUND', 'Clinician not found.');
  }

  return clinician;
}

export async function listSpecialties() {
  const rawSpecialties = await Clinician.distinct('specialty', {
    isActive: true,
  });

  return rawSpecialties
    .filter((value) => typeof value === 'string' && value.trim().length > 0)
    .map((value) => value.trim())
    .sort((left, right) => left.localeCompare(right));
}
