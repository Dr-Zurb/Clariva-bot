/**
 * Patient clinical-AI notice. No login. The consultation token is the proof.
 * Responses carry a status and the notice text. No name and no note.
 */

import { Request, Response } from 'express';
import { z } from 'zod';

import {
  clinicalAiNotice,
  grantConsentFromConsultationToken,
  visitConsentStatusFromToken,
  withdrawConsentFromConsultationToken,
} from '../services/chart-ai/clinical-ai-service';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';

const purposeSchema = z.enum(['chart', 'teleconsult']);
const captureSchema = z.enum(['join', 'link', 'qr']);

const tokenQuery = z.object({
  token: z.string().trim().min(1),
  purpose: purposeSchema,
}).strict();

const grantSchema = z.object({
  token: z.string().trim().min(1),
  purpose: purposeSchema,
  capture: captureSchema,
  noticeVersion: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).strict();

const withdrawSchema = z.object({
  token: z.string().trim().min(1),
  purpose: purposeSchema,
}).strict();

export const publicClinicalAiNotice = asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json(successResponse(clinicalAiNotice(), req));
});

export const publicClinicalAiConsentStatus = asyncHandler(async (req: Request, res: Response) => {
  const query = tokenQuery.parse(req.query);
  const status = await visitConsentStatusFromToken(query.token, query.purpose);
  res.status(200).json(successResponse({ status }, req));
});

export const publicClinicalAiConsentGrant = asyncHandler(async (req: Request, res: Response) => {
  const body = grantSchema.parse(req.body);
  const data = await grantConsentFromConsultationToken(body.token, {
    purpose: body.purpose,
    capture: body.capture,
    noticeVersion: body.noticeVersion,
  });
  res.status(200).json(successResponse({
    purpose: data.purpose,
    status: 'current' as const,
    capture: data.capture,
  }, req));
});

export const publicClinicalAiConsentWithdraw = asyncHandler(async (req: Request, res: Response) => {
  const body = withdrawSchema.parse(req.body);
  const data = await withdrawConsentFromConsultationToken(body.token, body.purpose);
  res.status(200).json(successResponse(data, req));
});
