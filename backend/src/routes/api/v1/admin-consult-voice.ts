/**
 * Admin consult voice routes (browser-recording bvr-18).
 *
 * Mounted at `/api/v1/admin/consult-voice`. Every route is gated by
 * `requireAdminJwtOrSecret`: an admin JWT or the CRON_SECRET, as for the
 * other admin routes. The operator's hand tools for a patient's erasure
 * request and the complaint or claim hold (BR-18, BP-8). No doctor or
 * patient button reaches them.
 */

import { Router } from 'express';
import { requireAdminJwtOrSecret } from '../../../middleware/require-admin';
import {
  clearErasureHoldHandler,
  eraseKeptVoiceHandler,
  listErasureRequestsHandler,
  setErasureHoldHandler,
} from '../../../controllers/admin-consult-voice-controller';

const router = Router();

router.use(requireAdminJwtOrSecret);

router.get('/erasure-requests', listErasureRequestsHandler);
router.post('/:sessionId/erase', eraseKeptVoiceHandler);
router.post('/:sessionId/hold', setErasureHoldHandler);
router.post('/:sessionId/hold/clear', clearErasureHoldHandler);

export default router;
