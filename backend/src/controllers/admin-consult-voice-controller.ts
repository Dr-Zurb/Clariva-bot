/**
 * Admin consult voice controller (browser-recording bvr-18).
 *
 * The operator's hand tools for kept browser voice recordings (BR-18,
 * BP-8). Gated by `requireAdminJwtOrSecret`, like the other admin routes:
 * an admin JWT (`req.adminActor` is the admin's auth id) or the
 * CRON_SECRET (`req.adminActor` is `'ops'`, which names no person). No
 * doctor or patient screen reaches these routes.
 *
 *   GET  /api/v1/admin/consult-voice/erasure-requests       — open requests
 *   POST /api/v1/admin/consult-voice/:sessionId/erase       — delete one kept recording
 *   POST /api/v1/admin/consult-voice/:sessionId/hold        — complaint or claim hold
 *   POST /api/v1/admin/consult-voice/:sessionId/hold/clear  — clear the hold
 *
 * `requestRef` is the grievance ticket reference: letters, digits, `-` and
 * `_` only, so no patient detail can ride along into the ledger.
 * Orchestration only (validate → service → respond).
 *
 * @see backend/src/services/consult-voice/kept-voice.ts
 */

import type { Request, Response } from 'express';
import { z } from 'zod';

import {
  clearErasureHold,
  eraseKeptVoiceOnRequest,
  listOpenErasureRequests,
  setErasureHold,
  type KeptVoiceActor,
} from '../services/consult-voice/kept-voice';
import { CONSULT_VOICE_HOLD_REASONS } from '../types/consult-voice-capture';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';

const sessionParamSchema = z.object({
  sessionId: z.string().uuid('sessionId must be a UUID'),
});

const requestRef = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/, 'requestRef must be a ticket reference: 3–64 letters, digits, - or _');

const eraseBodySchema = z
  .object({
    requestRef,
    /** The operator confirms the doctor was asked about any complaint or claim (BR-18). */
    doctorAsked: z.literal(true, { message: 'Ask the doctor about any complaint or claim first' }),
  })
  .strict();

const holdBodySchema = z
  .object({
    requestRef,
    reason: z.enum(CONSULT_VOICE_HOLD_REASONS),
  })
  .strict();

const clearBodySchema = z.object({ requestRef }).strict();

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

function operator(req: Request): Extract<KeptVoiceActor, { kind: 'operator' }> {
  const actor = req.adminActor;
  return { kind: 'operator', userId: actor && actor !== 'ops' ? actor : null };
}

export const listErasureRequestsHandler = asyncHandler(async (req: Request, res: Response) => {
  const { limit } = listQuerySchema.parse(req.query);
  const items = await listOpenErasureRequests(limit);
  res.status(200).json(successResponse({ items }, req));
});

export const eraseKeptVoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParamSchema.parse(req.params);
  const body = eraseBodySchema.parse(req.body ?? {});
  const result = await eraseKeptVoiceOnRequest({
    sessionId,
    actor: operator(req),
    requestRef: body.requestRef,
    correlationId: req.correlationId ?? '',
  });
  res.status(200).json(
    successResponse({ sessionId, deleted: true, files: result.files, pieces: result.pieces }, req),
  );
});

export const setErasureHoldHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParamSchema.parse(req.params);
  const body = holdBodySchema.parse(req.body ?? {});
  const view = await setErasureHold({
    sessionId,
    reason: body.reason,
    actor: operator(req),
    requestRef: body.requestRef,
    correlationId: req.correlationId ?? '',
  });
  res.status(200).json(successResponse(view, req));
});

export const clearErasureHoldHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParamSchema.parse(req.params);
  const body = clearBodySchema.parse(req.body ?? {});
  const view = await clearErasureHold({
    sessionId,
    actor: operator(req),
    requestRef: body.requestRef,
    correlationId: req.correlationId ?? '',
  });
  res.status(200).json(successResponse(view, req));
});
