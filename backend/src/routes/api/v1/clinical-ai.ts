/**
 * Clinical AI. Doctor only.
 */

import { Router } from 'express';

import {
  clinicalAiAgree,
  clinicalAiConsentGrant,
  clinicalAiConsentList,
  clinicalAiConsentWithdraw,
  clinicalAiDecision,
  clinicalAiStatus,
  clinicalAiWithdraw,
} from '../../../controllers/clinical-ai-controller';
import { authenticateToken } from '../../../middleware/auth';

const router = Router();

router.get('/status', authenticateToken, clinicalAiStatus);
router.post('/agreement', authenticateToken, clinicalAiAgree);
router.delete('/agreement', authenticateToken, clinicalAiWithdraw);
router.get('/consents', authenticateToken, clinicalAiConsentList);
router.post('/consents', authenticateToken, clinicalAiConsentGrant);
router.post('/consents/withdraw', authenticateToken, clinicalAiConsentWithdraw);
router.post('/decisions', authenticateToken, clinicalAiDecision);

export default router;
