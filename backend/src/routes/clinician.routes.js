import { Router } from 'express';
import {
  getClinicianById,
  getClinicians,
} from '../controllers/clinician.controller.js';
import { objectIdParam } from '../middleware/objectId.js';
import { optionalAuth } from '../middleware/optionalAuth.js';
import { validate } from '../middleware/validate.js';
import { clinicianListQuerySchema } from '../validators/clinician.validator.js';

const router = Router();

router.get(
  '/',
  optionalAuth,
  validate({ query: clinicianListQuerySchema }),
  getClinicians
);
router.get('/:id', objectIdParam('id'), getClinicianById);

export default router;
