/**
 * Doctor investigation-habit routes.
 *
 * Mounted at /api/v1/doctors/me/investigation-habits.
 */

import { Router } from 'express';
import { authenticateToken } from '../../../middleware/auth';
import {
  clearMyInvestigationHabitHandler,
  listMyInvestigationHabitsHandler,
} from '../../../controllers/doctor-investigation-habit-controller';

const router = Router();

router.get('/', authenticateToken, listMyInvestigationHabitsHandler);
router.post('/clear', authenticateToken, clearMyInvestigationHabitHandler);

export default router;
