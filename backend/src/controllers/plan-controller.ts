/**
 * A doctor's plan: their own view and changes, and the owner's changes.
 * Orchestration only. Admin routes stay on requireAdminJwtOrSecret.
 */

import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  changeOwnPlan,
  changePlanAsOwner,
  getDoctorPlan,
} from '../services/billing/plan-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

const planSchema = z.enum(['clinic', 'creator']);

const ownPlanSchema = z.object({ plan: planSchema }).strict();

const ownerPlanSchema = z
  .object({
    plan: planSchema.optional(),
    freeUntil: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, 'freeUntil must be YYYY-MM-01')
      .nullable()
      .optional(),
    paying: z.boolean().optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: 'Nothing to change',
  });

const doctorParamsSchema = z.object({ doctorId: z.string().uuid() });

function requireDoctorId(req: Request): string {
  const id = req.user?.id;
  if (!id) throw new UnauthorizedError('Authentication required');
  return id;
}

export const myPlanHandler = asyncHandler(async (req: Request, res: Response) => {
  const plan = await getDoctorPlan(requireDoctorId(req), req.correlationId ?? '');
  res.status(200).json(successResponse(plan, req));
});

export const changeMyPlanHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = requireDoctorId(req);
  const { plan } = ownPlanSchema.parse(req.body);
  const result = await changeOwnPlan(doctorId, plan, req.correlationId ?? '');
  res.status(200).json(successResponse(result, req));
});

export const changeDoctorPlanHandler = asyncHandler(async (req: Request, res: Response) => {
  const { doctorId } = doctorParamsSchema.parse(req.params);
  const change = ownerPlanSchema.parse(req.body);
  const result = await changePlanAsOwner(
    doctorId,
    change,
    req.adminActor,
    req.correlationId ?? ''
  );
  res.status(200).json(successResponse(result, req));
});
