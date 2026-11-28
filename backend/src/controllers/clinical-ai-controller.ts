/**
 * Clinical AI. Doctor only.
 * authenticateToken refuses a desk login. These routes do not opt one in.
 * The request logger records the path and the status, not the body.
 */

import { Request, Response } from 'express';
import { z } from 'zod';

import {
  agreeClinicalAi,
  clinicalAgentEntry,
  grantVerbalConsent,
  listPatientConsents,
  withdrawClinicalAi,
  withdrawPatientConsent,
} from '../services/chart-ai/clinical-ai-service';
import { CHART_DECISION_ACTIONS, recordChartDecision } from '../services/chart-ai/chart-decision';
import { CHART_EDIT_SECTIONS } from '../services/chart-ai/edit-operations';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

const purposeSchema = z.enum(['chart', 'teleconsult']);

const grantSchema = z.object({
  patientId: z.string().uuid(),
  purpose: purposeSchema,
  noticeVersion: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).strict();

const withdrawSchema = z.object({
  patientId: z.string().uuid(),
  purpose: purposeSchema,
}).strict();

const listQuery = z.object({
  patientId: z.string().uuid(),
}).strict();

const decisionSchema = z.object({
  action: z.enum(CHART_DECISION_ACTIONS),
  section: z.enum(CHART_EDIT_SECTIONS),
  count: z.number().int().min(1).max(40),
  model: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/).optional(),
}).strict();

function doctorId(req: Request): string {
  const id = req.user?.id;
  if (!id) throw new UnauthorizedError();
  return id;
}

export const clinicalAiStatus = asyncHandler(async (req: Request, res: Response) => {
  const data = await clinicalAgentEntry(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const clinicalAiAgree = asyncHandler(async (req: Request, res: Response) => {
  const data = await agreeClinicalAi(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const clinicalAiWithdraw = asyncHandler(async (req: Request, res: Response) => {
  const data = await withdrawClinicalAi(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const clinicalAiConsentGrant = asyncHandler(async (req: Request, res: Response) => {
  const body = grantSchema.parse(req.body);
  const data = await grantVerbalConsent(doctorId(req), body);
  res.status(200).json(successResponse(data, req));
});

export const clinicalAiConsentWithdraw = asyncHandler(async (req: Request, res: Response) => {
  const body = withdrawSchema.parse(req.body);
  const data = await withdrawPatientConsent(doctorId(req), body);
  res.status(200).json(successResponse(data, req));
});

export const clinicalAiDecision = asyncHandler(async (req: Request, res: Response) => {
  const body = decisionSchema.parse(req.body);
  await recordChartDecision({
    correlationId: req.correlationId || 'unknown',
    userId: doctorId(req),
    action: body.action,
    section: body.section,
    count: body.count,
    model: body.model,
  });
  res.status(200).json(successResponse({ recorded: true }, req));
});

export const clinicalAiConsentList = asyncHandler(async (req: Request, res: Response) => {
  const query = listQuery.parse(req.query);
  const data = await listPatientConsents(doctorId(req), query.patientId);
  res.status(200).json(successResponse({ consents: data }, req));
});
