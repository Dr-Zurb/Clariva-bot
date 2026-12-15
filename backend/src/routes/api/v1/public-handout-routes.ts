/**
 * Public handout routes. Mounted at /api/v1/public/handouts.
 * No auth middleware: the code in the link is the gate.
 */

import { Router } from 'express';
import {
  getSharedHandoutsHandler,
  openSharedHandoutHandler,
} from '../../../controllers/public-handout-controller';
import { publicHandoutLimiter } from '../../../middleware/rate-limiters';

const router = Router();

router.use(publicHandoutLimiter);

router.get('/:code', getSharedHandoutsHandler);
router.get('/:code/:handoutId/open', openSharedHandoutHandler);

export default router;
