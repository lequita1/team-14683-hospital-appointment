import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/', (_req, res) => {
  const dbStatus = getDbStatus();
  const isHealthy = dbStatus === 'connected';

  return sendSuccess(res, {
    statusCode: 200,
    message: isHealthy
      ? 'API service is running and database is connected.'
      : 'API service is running (database not connected).',
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      dbStatus,
    },
  });
});

export default router;
