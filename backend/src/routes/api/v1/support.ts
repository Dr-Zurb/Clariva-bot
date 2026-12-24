/**
 * Help requests, the clinic's side. Mounted at /api/v1/support.
 * Any active seat at the front desk may ask for help, whatever else it can do.
 */

import express, { Router } from 'express';
import { STAFF_CAPABILITIES } from '../../../auth/staff-capabilities';
import {
  addToSupportRequestHandler,
  listSupportRequestsHandler,
  readSupportRepliesHandler,
  recordAppCrashHandler,
  saveSupportPhotoHandler,
  sendSupportRequestHandler,
} from '../../../controllers/support-controller';
import { staffCapability } from '../../../middleware/allow-staff';
import { authenticateToken } from '../../../middleware/auth';
import { appCrashLimiter, supportSendLimiter } from '../../../middleware/rate-limiters';
import { resolveActingDoctor } from '../../../middleware/resolve-acting-doctor';

const router = Router();

router.use(staffCapability(...STAFF_CAPABILITIES), authenticateToken, resolveActingDoctor);

router.get('/requests', listSupportRequestsHandler);
router.post('/requests', supportSendLimiter, sendSupportRequestHandler);
router.post('/requests/read', readSupportRepliesHandler);
router.post('/requests/:id/messages', supportSendLimiter, addToSupportRequestHandler);
router.put(
  '/requests/:id/photo',
  supportSendLimiter,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '4mb' }),
  saveSupportPhotoHandler
);
router.post('/crashes', appCrashLimiter, recordAppCrashHandler);

export default router;
