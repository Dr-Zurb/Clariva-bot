/**
 * Social columns (soc-20).
 * Mounted at /api/v1/social/columns
 */

import { Router } from 'express';
import { authenticateToken } from '../../../middleware/auth';
import { requireSocialPlanToChange } from '../../../middleware/require-social-plan';
import {
  createSocialColumnHandler,
  deleteSocialColumnHandler,
  listSocialColumnsHandler,
  renameSocialColumnHandler,
} from '../../../controllers/social-card-controller';

const router = Router();

router.use(authenticateToken, requireSocialPlanToChange);

router.get('/', listSocialColumnsHandler);
router.post('/', createSocialColumnHandler);
router.patch('/:id', renameSocialColumnHandler);
router.delete('/:id', deleteSocialColumnHandler);

export default router;
