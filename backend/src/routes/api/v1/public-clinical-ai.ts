/**
 * Public clinical-AI notice. Consultation token where a patient is involved.
 */

import { Router } from 'express';

import {
  publicClinicalAiConsentGrant,
  publicClinicalAiConsentStatus,
  publicClinicalAiConsentWithdraw,
  publicClinicalAiNotice,
} from '../../../controllers/public-clinical-ai-controller';
import { publicSessionLimiter } from '../../../middleware/rate-limiters';

const router = Router();

router.get('/notice', publicSessionLimiter, publicClinicalAiNotice);
router.get('/consents', publicSessionLimiter, publicClinicalAiConsentStatus);
router.post('/consents', publicSessionLimiter, publicClinicalAiConsentGrant);
router.post('/consents/withdraw', publicSessionLimiter, publicClinicalAiConsentWithdraw);

export default router;
