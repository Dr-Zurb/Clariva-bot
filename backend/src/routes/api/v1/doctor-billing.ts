/**
 * Doctor billing: /api/v1/billing
 * authenticateToken only. Do not mount on the admin billing router.
 *
 * - GET  /me        the month: teleconsults, bill, invoices
 * - GET  /plan      the plan, and whether Social is open
 * - POST /plan      move to Clinic or Creator
 */

import { Router } from 'express';
import { myBillingHandler } from '../../../controllers/billing-controller';
import {
  changeMyPlanHandler,
  myPlanHandler,
} from '../../../controllers/plan-controller';
import { authenticateToken } from '../../../middleware/auth';

const router = Router();

router.get('/me', authenticateToken, myBillingHandler);
router.get('/plan', authenticateToken, myPlanHandler);
router.post('/plan', authenticateToken, changeMyPlanHandler);

export default router;
