import { Router } from 'express';
import { getClinicianSlots } from '../controllers/slot.controller.js';
import { objectIdParam } from '../middleware/objectId.js';
import { optionalAuth } from '../middleware/optionalAuth.js';
import { validate } from '../middleware/validate.js';
import { slotQuerySchema } from '../validators/slot.validator.js';

const router = Router();

router.get(
  '/:id/slots',
  objectIdParam('id'),
  optionalAuth,
  validate({ query: slotQuerySchema }),
  getClinicianSlots
);

export default router;
