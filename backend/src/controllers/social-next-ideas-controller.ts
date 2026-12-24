/**
 * What worked, and AxoAid's weekly ideas. No input besides the sign-in.
 */

import { Request, Response } from 'express';
import { addNextIdeasNow, getNextIdeas } from '../services/social-next-ideas-service';
import { getWhatWorked } from '../services/social-what-worked-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

function getUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

export const getWhatWorkedHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getWhatWorked(getUserId(req), req.correlationId || 'unknown');
  res.status(200).json(successResponse(data, req));
});

export const getNextIdeasHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await getNextIdeas(getUserId(req), req.correlationId || 'unknown');
  res.status(200).json(successResponse(data, req));
});

export const addNextIdeasHandler = asyncHandler(async (req: Request, res: Response) => {
  const data = await addNextIdeasNow(getUserId(req), req.correlationId || 'unknown');
  res.status(200).json(successResponse(data, req));
});
