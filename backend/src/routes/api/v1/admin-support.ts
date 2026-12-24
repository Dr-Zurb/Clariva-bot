/**
 * Help requests, the Axolem team's side. Mounted at /api/v1/admin/support.
 * An admin's own sign-in only. The shared ops secret does not open this one,
 * because a request can hold patient details and each opening is audited by name.
 */

import { Router } from 'express';
import {
  answerSupportRequestHandler,
  listSupportDeskHandler,
  openSupportRequestHandler,
  setSupportBugFixedHandler,
  setSupportRequestBugHandler,
  setSupportRequestDoneHandler,
} from '../../../controllers/admin-support-controller';
import { authenticateToken } from '../../../middleware/auth';
import { requireAdmin } from '../../../middleware/require-admin';

const router = Router();

router.use(authenticateToken, requireAdmin);

router.get('/', listSupportDeskHandler);
router.post('/requests/:id/open', openSupportRequestHandler);
router.post('/requests/:id/messages', answerSupportRequestHandler);
router.put('/requests/:id/done', setSupportRequestDoneHandler);
router.put('/requests/:id/bug', setSupportRequestBugHandler);
router.put('/bugs/:id/fixed', setSupportBugFixedHandler);

export default router;
