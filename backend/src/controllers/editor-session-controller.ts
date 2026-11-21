/**
 * Empty editor home probe. No cards, no name, no email.
 */

import type { Request, Response } from 'express';
import { editorPowersFromStored } from '../auth/editor-powers';
import { readOwnEditorRounds } from '../services/clinic-staff-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

export const getEditorSessionHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  const roundsIncluded = await readOwnEditorRounds(userId, req.correlationId || 'unknown');
  res.status(200).json(
    successResponse(
      {
        ready: true,
        capabilities: editorPowersFromStored(req.staffCapabilities),
        roundsIncluded,
      },
      req
    )
  );
});
