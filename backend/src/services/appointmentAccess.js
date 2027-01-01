import { Clinician } from '../models/Clinician.js';
import { Patient } from '../models/Patient.js';
import { AppError } from '../utils/apiResponse.js';

function forbidden() {
  return new AppError(
    403,
    'FORBIDDEN',
    'You do not have permission to access this appointment.'
  );
}

export async function getAppointmentListScope(user) {
  if (user.role === 'patient') {
    const patient = await Patient.findOne({ userId: user.id })
      .select('_id')
      .lean();

    return patient ? { patientId: patient._id } : null;
  }

  if (user.role === 'clinician') {
    const clinician = await Clinician.findOne({ userId: user.id })
      .select('_id')
      .lean();

    return clinician ? { clinicianId: clinician._id } : null;
  }

  throw forbidden();
}

export async function assertAppointmentAccess(appointment, user) {
  if (user.role === 'receptionist') {
    return;
  }

  if (user.role === 'patient') {
    const patient = await Patient.findOne({ userId: user.id })
      .select('_id')
      .lean();

    if (patient && appointment.patientId.toString() === patient._id.toString()) {
      return;
    }

    throw forbidden();
  }

  if (user.role === 'clinician') {
    const clinician = await Clinician.findOne({ userId: user.id })
      .select('_id')
      .lean();

    if (
      clinician &&
      appointment.clinicianId.toString() === clinician._id.toString()
    ) {
      return;
    }
  }

  throw forbidden();
}
