import bcrypt from 'bcryptjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Clinician } from '../models/Clinician.js';
import { Patient } from '../models/Patient.js';
import { Schedule } from '../models/Schedule.js';
import { User } from '../models/User.js';
import { generateSlots } from '../services/slotGeneration.service.js';

const BCRYPT_COST = 12;
const SEED_PASSWORD_PLACEHOLDERS = new Set([
  '<replace_with_strong_seed_password>',
  'changeme',
  'secret',
]);
const WEEKDAYS = [1, 2, 3, 4, 5];
const CLINICIAN_SCHEDULE = {
  startTime: '09:00',
  endTime: '17:00',
  slotDurationMinutes: 30,
};

const CLINICIAN_SEEDS = [
  {
    fullName: 'Dr. Avery Bennett',
    email: 'clinician.avery@example.test',
    specialty: 'Family Medicine',
    department: 'Outpatient Clinic A',
  },
  {
    fullName: 'Dr. Jordan Lee',
    email: 'clinician.jordan@example.test',
    specialty: 'Pediatrics',
    department: 'Outpatient Clinic B',
  },
  {
    fullName: 'Dr. Morgan Chen',
    email: 'clinician.morgan@example.test',
    specialty: 'Dermatology',
    department: 'Outpatient Clinic A',
  },
  {
    fullName: 'Dr. Riley Patel',
    email: 'clinician.riley@example.test',
    specialty: 'Cardiology',
    department: 'Outpatient Clinic B',
  },
  {
    fullName: 'Dr. Casey Nguyen',
    email: 'clinician.casey@example.test',
    specialty: 'Orthopedics',
    department: 'Outpatient Clinic A',
  },
  {
    fullName: 'Dr. Taylor Rivera',
    email: 'clinician.taylor@example.test',
    specialty: 'Neurology',
    department: 'Outpatient Clinic B',
  },
];

const RECEPTIONIST_SEED = {
  fullName: 'Demo Receptionist',
  email: 'receptionist@example.test',
  role: 'receptionist',
};

const PATIENT_SEEDS = [
  {
    fullName: 'Demo Patient One',
    email: 'patient.one@example.test',
  },
  {
    fullName: 'Demo Patient Two',
    email: 'patient.two@example.test',
  },
];

function getSeedPassword() {
  const password = env.SEED_DEFAULT_PASSWORD;
  if (
    !password ||
    password.length < 8 ||
    password.length > 128 ||
    SEED_PASSWORD_PLACEHOLDERS.has(password.trim().toLowerCase())
  ) {
    throw new Error(
      'Set SEED_DEFAULT_PASSWORD to a non-placeholder value between 8 and 128 characters before seeding.'
    );
  }

  return password;
}

function getSeedDateRange(now = new Date()) {
  const clinicDate = new Date(
    now.getTime() + env.CLINIC_UTC_OFFSET_MINUTES * 60_000
  );
  const from = [
    clinicDate.getUTCFullYear().toString().padStart(4, '0'),
    (clinicDate.getUTCMonth() + 1).toString().padStart(2, '0'),
    clinicDate.getUTCDate().toString().padStart(2, '0'),
  ].join('-');
  const toDate = new Date(`${from}T00:00:00.000Z`);
  toDate.setUTCDate(toDate.getUTCDate() + 13);
  const to = [
    toDate.getUTCFullYear().toString().padStart(4, '0'),
    (toDate.getUTCMonth() + 1).toString().padStart(2, '0'),
    toDate.getUTCDate().toString().padStart(2, '0'),
  ].join('-');

  return { from, to };
}

async function upsertUser({ fullName, email, role, passwordHash }) {
  const user = await User.findOneAndUpdate(
    { email },
    {
      $setOnInsert: {
        fullName,
        email,
        role,
        passwordHash,
        isActive: true,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  if (!user) {
    throw new Error(`Failed to create or load seed account ${email}.`);
  }

  if (user.role !== role) {
    throw new Error(
      `Seed account ${email} has role "${user.role}", expected "${role}".`
    );
  }

  return user;
}

async function upsertClinicianProfile(user, clinicianSeed) {
  const clinician = await Clinician.findOneAndUpdate(
    { userId: user._id },
    {
      $setOnInsert: {
        userId: user._id,
        fullName: clinicianSeed.fullName,
        specialty: clinicianSeed.specialty,
        department: clinicianSeed.department,
        isActive: true,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  if (!clinician) {
    throw new Error(`Failed to create or load clinician ${clinicianSeed.email}.`);
  }

  return clinician;
}

async function upsertPatientProfile(user, patientSeed) {
  const patient = await Patient.findOneAndUpdate(
    { userId: user._id },
    {
      $setOnInsert: {
        userId: user._id,
        fullName: patientSeed.fullName,
        email: patientSeed.email,
        isFictionalData: true,
      },
    },
    {
      upsert: true,
      returnDocument: 'after',
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );

  if (!patient) {
    throw new Error(`Failed to create or load patient ${patientSeed.email}.`);
  }

  return patient;
}

async function upsertWeekdaySchedules(clinicianId) {
  for (const dayOfWeek of WEEKDAYS) {
    await Schedule.findOneAndUpdate(
      {
        clinicianId,
        dayOfWeek,
        ...CLINICIAN_SCHEDULE,
        effectiveFrom: { $exists: false },
        effectiveTo: { $exists: false },
      },
      {
        $setOnInsert: {
          clinicianId,
          dayOfWeek,
          ...CLINICIAN_SCHEDULE,
          isActive: true,
        },
      },
      {
        upsert: true,
        returnDocument: 'after',
        setDefaultsOnInsert: true,
      }
    );
  }
}

export async function seedDemoData() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed demo data in production.');
  }

  const password = getSeedPassword();
  if (!env.MONGODB_URI || env.MONGODB_URI.includes('<username>')) {
    throw new Error('Set MONGODB_URI before running the seed script.');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  await connectDB(env.MONGODB_URI);

  try {
    const clinicians = [];
    for (const clinicianSeed of CLINICIAN_SEEDS) {
      const user = await upsertUser({
        ...clinicianSeed,
        role: 'clinician',
        passwordHash,
      });
      const clinician = await upsertClinicianProfile(user, clinicianSeed);
      clinicians.push(clinician);
      await upsertWeekdaySchedules(clinician._id);
    }

    await upsertUser({
      ...RECEPTIONIST_SEED,
      passwordHash,
    });

    for (const patientSeed of PATIENT_SEEDS) {
      const user = await upsertUser({
        ...patientSeed,
        role: 'patient',
        passwordHash,
      });
      await upsertPatientProfile(user, patientSeed);
    }

    const slotSummary = await generateSlots(getSeedDateRange());
    console.log(
      `[seed] Demo data ready: ${clinicians.length} clinicians, 1 receptionist, ${PATIENT_SEEDS.length} patients; ${slotSummary.insertedCount} slots inserted.`
    );
  } finally {
    await disconnectDB();
  }
}

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMainModule) {
  seedDemoData().catch((error) => {
    console.error('[seed] Failed:', error.message);
    process.exitCode = 1;
  });
}
