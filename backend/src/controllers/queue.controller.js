import {
  checkInAppointment,
  listQueue,
  updateQueueStatus,
} from '../services/queue.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { serializeQueueEntry } from '../utils/serializers.js';

export async function checkIn(req, res) {
  const entry = await checkInAppointment({
    appointmentId: req.validated.body.appointmentId,
    user: req.user,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Patient checked in and added to queue.',
    data: serializeQueueEntry(entry),
  });
}

export async function getQueue(req, res) {
  const result = await listQueue({
    query: req.validated.query,
    user: req.user,
  });

  return sendSuccess(res, {
    data: result.entries.map(serializeQueueEntry),
    meta: result.meta,
  });
}

export async function changeQueueStatus(req, res) {
  const entry = await updateQueueStatus({
    queueId: req.params.id,
    status: req.validated.body.status,
    user: req.user,
  });

  return sendSuccess(res, {
    message: 'Queue status updated successfully.',
    data: serializeQueueEntry(entry),
  });
}
