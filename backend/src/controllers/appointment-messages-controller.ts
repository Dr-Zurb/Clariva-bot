/**
 * GET /api/v1/appointments/:id/messages
 * Metadata only. No message text, phone, or link.
 */

import { Request, Response } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';
import { requireResolvedDoctor } from '../middleware/resolve-acting-doctor';
import { validateGetAppointmentParams } from '../utils/validation';
import { getVisitMessageView } from '../services/patient-message-record-service';

export const getAppointmentMessagesHandler = asyncHandler(async (req: Request, res: Response) => {
  const { doctorId } = requireResolvedDoctor(req);
  const { id } = validateGetAppointmentParams(req.params);
  const view = await getVisitMessageView(id, doctorId);
  res.status(200).json(successResponse(view, req));
});
