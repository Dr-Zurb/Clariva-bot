/**
 * Social belongs to the Creator plan. On a plan without it, a doctor can still
 * read their own posts, and nothing can be added, changed or sent.
 * Run after authenticateToken. For editors, run after resolveEditorSeat.
 */

import type { NextFunction, Request, Response } from 'express';
import { isEditorRole } from '../auth/staff-roles';
import { isSocialOpen } from '../services/billing/plan-service';
import { findStaffLinkForAuth } from '../services/clinic-staff-service';
import { asyncHandler } from '../utils/async-handler';
import { SocialLockedError, UnauthorizedError } from '../utils/errors';

const EDITOR_MESSAGE = 'Social is locked on the doctor’s plan, so changes cannot be saved.';

/** Refuses when Social is locked, whatever the method. */
export const requireSocialPlan = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const user = req.user;
    if (!user) {
      throw new UnauthorizedError('Authentication required');
    }
    const correlationId = req.correlationId || 'unknown';
    const isEditor = isEditorRole(user.app_metadata?.role);
    const link = isEditor ? await findStaffLinkForAuth(user.id, correlationId) : null;
    const doctorId = link ? link.doctorId : user.id;
    if (!(await isSocialOpen(doctorId, correlationId))) {
      throw new SocialLockedError(isEditor ? EDITOR_MESSAGE : undefined);
    }
    next();
  }
);

/** Lets reading through and refuses every change. */
export function requireSocialPlanToChange(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD') {
    next();
    return;
  }
  requireSocialPlan(req, res, next);
}
