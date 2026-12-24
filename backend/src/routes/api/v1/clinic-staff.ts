/**
 * GET /api/v1/clinic-staff/me — acting-doctor context for /desk (P4).
 * GET /api/v1/clinic-staff/hisab?date=YYYY-MM-DD — day's desk tally.
 * GET/POST /api/v1/clinic-staff + PATCH/DELETE /:id — doctor Settings (no allowStaff).
 */

import { Router } from 'express';
import { authenticateToken } from '../../../middleware/auth';
import { allowStaffSession, staffCapability } from '../../../middleware/allow-staff';
import { allowEditorSession } from '../../../middleware/allow-editor';
import { resolveActingDoctor } from '../../../middleware/resolve-acting-doctor';
import { resolveEditorSeat } from '../../../middleware/resolve-editor';
import { requireSocialPlan } from '../../../middleware/require-social-plan';
import { clinicStaffProvisionLimiter } from '../../../middleware/rate-limiters';
import { getClinicStaffMeHandler } from '../../../controllers/clinic-staff-controller';
import { getEditorSessionHandler } from '../../../controllers/editor-session-controller';
import { getDeskHisabHandler } from '../../../controllers/visit-payments-controller';
import {
  deleteDoctorClinicStaffHandler,
  listDoctorClinicStaffHandler,
  patchDoctorClinicStaffHandler,
  provisionDoctorClinicStaffHandler,
  provisionDoctorEditorHandler,
} from '../../../controllers/doctor-clinic-staff-controller';

const router = Router();

router.get('/me', allowStaffSession, authenticateToken, resolveActingDoctor, getClinicStaffMeHandler);
router.get(
  '/editor-session',
  allowEditorSession,
  authenticateToken,
  resolveEditorSeat,
  getEditorSessionHandler
);
router.get('/hisab', staffCapability('front_desk'), authenticateToken, resolveActingDoctor, getDeskHisabHandler);
router.get('/', authenticateToken, listDoctorClinicStaffHandler);
router.post(
  '/',
  authenticateToken,
  clinicStaffProvisionLimiter,
  provisionDoctorClinicStaffHandler
);
router.post(
  '/editors',
  authenticateToken,
  requireSocialPlan,
  clinicStaffProvisionLimiter,
  provisionDoctorEditorHandler
);
router.patch('/:id', authenticateToken, patchDoctorClinicStaffHandler);
router.delete('/:id', authenticateToken, deleteDoctorClinicStaffHandler);

export default router;
