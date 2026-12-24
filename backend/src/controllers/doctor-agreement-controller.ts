/**
 * What a doctor agreed to.
 *
 * GET  /api/v1/agreements        what is agreed, and whether "Later" still works
 * POST /api/v1/agreements        agree to the versions shown
 * POST /api/v1/agreements/later  not now
 *
 * The doctor comes from the token. Staff logins are refused: they cannot
 * accept for the clinic.
 */

import type { Request, Response } from 'express';
import { z } from 'zod';
import { isEditorRole, isStaffRole } from '../auth/staff-roles';
import { LEGAL_DOCUMENTS, type LegalDocument } from '../constants/legal-documents';
import {
  agreeToLegalDocuments,
  chooseAgreementLater,
  getDoctorAgreementStatus,
} from '../services/doctor-agreement-service';
import { asyncHandler } from '../utils/async-handler';
import { ForbiddenError, UnauthorizedError, ValidationError } from '../utils/errors';
import { successResponse } from '../utils/response';

const DOCUMENT_NAMES = LEGAL_DOCUMENTS.map(({ document }) => document) as [
  LegalDocument,
  ...LegalDocument[],
];

const agreeBodySchema = z
  .object({
    documents: z
      .array(
        z
          .object({
            document: z.enum(DOCUMENT_NAMES),
            version: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          })
          .strict()
      )
      .min(1)
      .max(10),
  })
  .strict();

function requireDoctorId(req: Request): string {
  const user = req.user;
  if (!user?.id) throw new UnauthorizedError('Authentication required');
  const role = user.app_metadata?.role;
  if (isStaffRole(role) || isEditorRole(role)) {
    throw new ForbiddenError('Only the doctor can agree for the clinic');
  }
  return user.id;
}

export const getAgreementsHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = requireDoctorId(req);
  const status = await getDoctorAgreementStatus(doctorId, req.correlationId || 'unknown');
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse(status, req));
});

export const agreeHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = requireDoctorId(req);
  const body = agreeBodySchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.issues[0]?.message ?? 'Invalid request body');
  }
  const status = await agreeToLegalDocuments(
    doctorId,
    body.data.documents,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse(status, req));
});

export const agreeLaterHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = requireDoctorId(req);
  const status = await chooseAgreementLater(doctorId, req.correlationId || 'unknown');
  res.status(200).json(successResponse(status, req));
});
