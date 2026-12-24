/**
 * What worked, and what to post next. Doctor only, on a plan with Social.
 * Mounted at /api/v1/social/next
 */

import { Router } from 'express';
import {
  addNextIdeasHandler,
  getNextIdeasHandler,
  getWhatWorkedHandler,
} from '../../../controllers/social-next-ideas-controller';
import { authenticateToken } from '../../../middleware/auth';
import { lioraAskLimiter } from '../../../middleware/rate-limiters';
import { requireSocialPlan } from '../../../middleware/require-social-plan';

const router = Router();

router.use(authenticateToken, requireSocialPlan);
router.get('/what-worked', getWhatWorkedHandler);
router.get('/ideas', getNextIdeasHandler);
router.post('/ideas', lioraAskLimiter, addNextIdeasHandler);

export default router;
