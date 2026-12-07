/**
 * Confirm the signed-in editor still has an active clinic_staff row.
 * Does not set an acting doctor and does not read cards.
 */

import type { NextFunction, Request, Response } from 'express';
import { isEditorRole } from '../auth/staff-roles';
import { findStaffLinkForAuth } from '../services/clinic-staff-service';
import { asyncHandler } from '../utils/async-handler';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export const resolveEditorSeat = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const user = req.user;
    if (!user) {
      throw new UnauthorizedError('Authentication required');
    }
    if (!isEditorRole(user.app_metadata?.role)) {
      throw new ForbiddenError('Staff access is not permitted on this endpoint');
    }

    const link = await findStaffLinkForAuth(user.id, req.correlationId || 'unknown');
    if (!link || link.role !== 'editor') {
      throw new ForbiddenError('Staff account is not linked to a practice');
    }
    if (link.status === 'suspended') {
      throw new ForbiddenError('Staff access has been suspended');
    }

    req.staffCapabilities = link.capabilities;
    next();
  }
);
