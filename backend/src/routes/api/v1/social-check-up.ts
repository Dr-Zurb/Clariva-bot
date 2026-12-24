/**
 * The Instagram check-up and the posting plan. Doctor only, on a plan with Social.
 * Mounted at /api/v1/social/check-up
 */

import { Router } from 'express';
import {
  getPostingPlanHandler,
  getSocialCheckUpHandler,
  savePostingPlanHandler,
  suggestPostingPlanHandler,
} from '../../../controllers/social-check-up-controller';
import { authenticateToken } from '../../../middleware/auth';
import { lioraAskLimiter } from '../../../middleware/rate-limiters';
import { requireSocialPlan } from '../../../middleware/require-social-plan';

const router = Router();

router.use(authenticateToken, requireSocialPlan);
router.get('/', getSocialCheckUpHandler);
router.get('/plan', getPostingPlanHandler);
router.put('/plan', savePostingPlanHandler);
router.post('/plan/suggestion', lioraAskLimiter, suggestPostingPlanHandler);

export default router;
