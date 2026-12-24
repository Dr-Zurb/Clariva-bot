/** What a doctor agreed to. Mounted at `/api/v1/agreements`. Doctor JWT only. */

import { Router } from 'express';
import {
  agreeHandler,
  agreeLaterHandler,
  getAgreementsHandler,
} from '../../../controllers/doctor-agreement-controller';
import { authenticateToken } from '../../../middleware/auth';

const router = Router();

router.get('/', authenticateToken, getAgreementsHandler);
router.post('/', authenticateToken, agreeHandler);
router.post('/later', authenticateToken, agreeLaterHandler);

export default router;
