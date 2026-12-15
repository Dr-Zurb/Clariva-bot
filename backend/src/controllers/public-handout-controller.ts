/**
 * The page a patient opens from the QR on a prescription. No sign-in: the code
 * in the link is the gate. Nothing about the patient is returned.
 *
 * GET /api/v1/public/handouts/:code
 * GET /api/v1/public/handouts/:code/:handoutId/open
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { getSharedHandouts, openSharedHandout } from '../services/prescription-handout-service';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';

const codeParamsSchema = z.object({ code: z.string().regex(/^[A-Za-z0-9]{16}$/) });
const openParamsSchema = codeParamsSchema.extend({ handoutId: z.string().uuid() });

export const getSharedHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const { code } = codeParamsSchema.parse(req.params);
  const shared = await getSharedHandouts(code, req.correlationId || 'unknown');
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse(shared, req));
});

/** Sends the browser to a fresh file link, so a page left open still works. */
export const openSharedHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const { code, handoutId } = openParamsSchema.parse(req.params);
  const { url } = await openSharedHandout(code, handoutId, req.correlationId || 'unknown');
  res.set('Cache-Control', 'private, no-store');
  res.set('Referrer-Policy', 'no-referrer');
  res.redirect(302, url);
});
