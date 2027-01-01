import { Patient } from '../models/Patient.js';

export async function findOrCreatePatientForUser(user) {
  const patient = await Patient.findOne({ userId: user.id }).lean();
  if (patient) {
    return patient;
  }

  try {
    return await Patient.create({
      userId: user.id,
      fullName: user.fullName,
      email: user.email,
    });
  } catch (error) {
    if (error?.code !== 11000) {
      throw error;
    }

    const concurrentlyCreatedPatient = await Patient.findOne({
      userId: user.id,
    }).lean();
    if (!concurrentlyCreatedPatient) {
      throw error;
    }

    return concurrentlyCreatedPatient;
  }
}

export async function findPatientById(patientId) {
  return Patient.findById(patientId).select('_id').lean();
}
