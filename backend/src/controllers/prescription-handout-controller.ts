/**
 * Library guides given at a visit.
 *
 * GET    /api/v1/prescriptions/:id/handouts
 * POST   /api/v1/prescriptions/:id/handouts
 * GET    /api/v1/prescriptions/:id/handouts/printable
 * GET    /api/v1/prescriptions/:id/handouts/pdf?ids=a,b
 * GET    /api/v1/prescriptions/:id/handouts/:handoutId/open-url
 * DELETE /api/v1/prescriptions/:id/handouts/:handoutId
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { listPrintableHandouts, printHandouts } from '../services/handout-print-service';
import {
  giveHandouts,
  listPrescriptionHandouts,
  openPrescriptionHandout,
  takeBackHandout,
} from '../services/prescription-handout-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { handoutIdListSchema, handoutIdsSchema } from '../utils/handout-validation';
import { successResponse } from '../utils/response';

const prescriptionParamsSchema = z.object({ id: z.string().uuid() });
const handoutParamsSchema = prescriptionParamsSchema.extend({ handoutId: z.string().uuid() });
const giveSchema = z.object({ handoutIds: handoutIdsSchema });
const printSchema = z.object({ ids: handoutIdListSchema });

function doctorId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

export const listPrescriptionHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = prescriptionParamsSchema.parse(req.params);
  const handouts = await listPrescriptionHandouts(id, userId, req.correlationId || 'unknown');
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse({ handouts }, req));
});

export const giveHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = prescriptionParamsSchema.parse(req.params);
  const { handoutIds } = giveSchema.parse(req.body);
  const handouts = await giveHandouts(id, handoutIds, userId, req.correlationId || 'unknown');
  res.status(200).json(successResponse({ handouts }, req));
});

export const listPrintableHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = prescriptionParamsSchema.parse(req.params);
  const handouts = await listPrintableHandouts(id, userId, req.correlationId || 'unknown');
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse({ handouts }, req));
});

/** The chosen guides without the prescription, for a clinic that prints on its own pad. */
export const getHandoutsPdfHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = prescriptionParamsSchema.parse(req.params);
  const { ids } = printSchema.parse(req.query);
  const bytes = await printHandouts(id, ids, userId, req.correlationId || 'unknown');
  res.set('Content-Type', 'application/pdf');
  res.set('Cache-Control', 'private, no-store');
  res.status(200).send(bytes);
});

export const openPrescriptionHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id, handoutId } = handoutParamsSchema.parse(req.params);
  const result = await openPrescriptionHandout(
    id,
    handoutId,
    userId,
    req.correlationId || 'unknown'
  );
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse(result, req));
});

export const takeBackHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id, handoutId } = handoutParamsSchema.parse(req.params);
  await takeBackHandout(id, handoutId, userId, req.correlationId || 'unknown');
  res.status(200).json(successResponse({ removed: true }, req));
});
