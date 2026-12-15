/**
 * Doctor investigation-habit controller.
 *
 * GET  /api/v1/doctors/me/investigation-habits
 * POST /api/v1/doctors/me/investigation-habits/clear
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';
import { UnauthorizedError } from '../utils/errors';
import {
  clearMyInvestigationHabit,
  listMyInvestigationHabits,
} from '../services/doctor-investigation-habit-service';

const clearInvestigationHabitSchema = z.object({
  key: z
    .string()
    .trim()
    .max(220)
    .regex(/^(panel|analyte|imaging|custom):.+$/),
});

export const listMyInvestigationHabitsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const correlationId = req.correlationId || 'unknown';
    const habits = await listMyInvestigationHabits(correlationId, userId);

    res.set('Cache-Control', 'private, no-store');
    res.status(200).json(successResponse({ habits }, req));
  }
);

export const clearMyInvestigationHabitHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }

    const { key } = clearInvestigationHabitSchema.parse(req.body);
    const correlationId = req.correlationId || 'unknown';
    const result = await clearMyInvestigationHabit(correlationId, userId, key);

    res.set('Cache-Control', 'no-store');
    res.status(200).json(successResponse(result, req));
  }
);
