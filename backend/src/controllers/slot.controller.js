import { listClinicianSlots } from '../services/slot.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeSlot } from '../utils/serializers.js';

export async function getClinicianSlots(req, res) {
  const result = await listClinicianSlots({
    clinicianId: req.params.id,
    query: req.validated.query,
    user: req.user,
  });

  return sendSuccess(res, {
    data: result.slots.map((slot) =>
      serializeSlot(slot, {
        includeActiveAppointmentId: result.includeActiveAppointmentId,
      })
    ),
  });
}
