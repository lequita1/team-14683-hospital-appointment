import {
  getClinicianById as readClinicianById,
  listClinicians as readClinicians,
  listSpecialties as readSpecialties,
} from '../services/clinician.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeClinician } from '../utils/serializers.js';

export async function getClinicians(req, res) {
  const result = await readClinicians({
    query: req.validated.query,
    user: req.user,
  });

  return sendSuccess(res, {
    data: result.clinicians.map(serializeClinician),
    meta: result.meta,
  });
}

export async function getClinicianById(req, res) {
  const clinician = await readClinicianById({
    clinicianId: req.params.id,
  });

  return sendSuccess(res, {
    data: serializeClinician(clinician),
  });
}

export async function getSpecialties(_req, res) {
  const specialties = await readSpecialties();

  return sendSuccess(res, {
    data: specialties,
  });
}
