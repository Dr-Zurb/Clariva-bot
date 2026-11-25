/**
 * Halo Sense. Doctor only.
 * authenticateToken refuses a desk login and an editor login. These routes do not opt either in.
 * The request logger records the path and the status, not the body.
 */

import { Router } from 'express';

import {
  lioraAgree,
  lioraAsk,
  lioraIdeaTitles,
  lioraNoteAdd,
  lioraNoteDelete,
  lioraNoteEdit,
  lioraNotes,
  lioraNotesClear,
  lioraProfile,
  lioraProfileClear,
  lioraProfileUpdate,
  lioraStatus,
  lioraWithdraw,
} from '../../../controllers/liora-controller';
import { authenticateToken } from '../../../middleware/auth';
import { lioraAskLimiter } from '../../../middleware/rate-limiters';

const router = Router();

router.get('/status', authenticateToken, lioraStatus);
router.post('/agreement', authenticateToken, lioraAgree);
router.delete('/agreement', authenticateToken, lioraWithdraw);
router.get('/profile', authenticateToken, lioraProfile);
router.patch('/profile', authenticateToken, lioraProfileUpdate);
router.delete('/profile', authenticateToken, lioraProfileClear);
router.get('/notes', authenticateToken, lioraNotes);
router.post('/notes', authenticateToken, lioraNoteAdd);
router.delete('/notes', authenticateToken, lioraNotesClear);
router.patch('/notes/:id', authenticateToken, lioraNoteEdit);
router.delete('/notes/:id', authenticateToken, lioraNoteDelete);
router.post('/idea-titles', authenticateToken, lioraAskLimiter, lioraIdeaTitles);
router.post('/ask', authenticateToken, lioraAskLimiter, lioraAsk);

export default router;
