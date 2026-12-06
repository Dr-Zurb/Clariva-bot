/**
 * Consult voice capture endpoints (browser-recording bvr-09).
 *
 * Patient: the waiting-room answer. No login; the consultation token in
 * the body is the proof, matched to the session's appointment.
 * Doctor: start, piece upload permission, confirm, finish, the view, and
 * the keep choice (bvr-13). Supabase JWT; the service checks the consult
 * is the doctor's own.
 *
 * Controllers validate with Zod and hand off. No audio passes through
 * here (BC-1).
 */

import { Request, Response } from 'express';
import { z } from 'zod';

import {
  confirmPiece,
  finishCapture,
  getDoctorCaptureView,
  getPatientAnswer,
  mintPieceUpload,
  setKeepChoice,
  setPatientAnswer,
  startCapture,
} from '../services/consult-voice/service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

const sessionParam = z.object({ sessionId: z.string().uuid() });

const tokenBody = z.object({ token: z.string().trim().min(1).max(4096) }).strict();

const answerBody = z
  .object({
    token: z.string().trim().min(1).max(4096),
    answer: z.enum(['yes', 'no']),
    answeredBy: z.enum(['patient', 'guardian']),
    noticeVersion: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    noticeLanguage: z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/),
  })
  .strict();

/** Epoch ms of the recorder run's start (bvr-10). 2020-01-01 … 2100-01-01. */
const stretchSchema = z.number().int().min(1_577_836_800_000).max(4_102_444_800_000);

const startBody = z.object({ stretch: stretchSchema }).strict();

const pieceBody = z
  .object({
    stretch: stretchSchema,
    seq: z.number().int().min(0).max(100_000),
    mimeType: z.enum(['audio/webm', 'audio/mp4', 'audio/ogg']),
  })
  .strict();

/** bvr-13: the doctor's tick. A boolean only; no default (BR-4 lives in the record). */
const keepBody = z.object({ keep: z.boolean() }).strict();

function doctorId(req: Request): string {
  const id = req.user?.id;
  if (!id) throw new UnauthorizedError('Authentication required');
  return id;
}

// --- patient -----------------------------------------------------------------

/** POST /api/v1/consultation/:sessionId/voice-capture/answer/status */
export const getVoiceAnswerHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const { token } = tokenBody.parse(req.body ?? {});
  const data = await getPatientAnswer({ sessionId, token });
  res.status(200).json(successResponse(data, req));
});

/** POST /api/v1/consultation/:sessionId/voice-capture/answer */
export const setVoiceAnswerHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const body = answerBody.parse(req.body ?? {});
  const data = await setPatientAnswer({
    sessionId,
    token: body.token,
    answer: body.answer,
    answeredBy: body.answeredBy,
    noticeVersion: body.noticeVersion,
    noticeLanguage: body.noticeLanguage,
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});

// --- doctor ------------------------------------------------------------------

/** GET /api/v1/consultation/:sessionId/voice-capture */
export const getVoiceCaptureHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const data = await getDoctorCaptureView({ sessionId, doctorId: doctorId(req) });
  res.status(200).json(successResponse(data, req));
});

/** POST /api/v1/consultation/:sessionId/voice-capture/start */
export const startVoiceCaptureHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const { stretch } = startBody.parse(req.body ?? {});
  const data = await startCapture({
    sessionId,
    doctorId: doctorId(req),
    stretch,
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});

/** POST /api/v1/consultation/:sessionId/voice-capture/pieces */
export const mintVoicePieceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const body = pieceBody.parse(req.body ?? {});
  const data = await mintPieceUpload({ sessionId, doctorId: doctorId(req), ...body });
  res.status(200).json(successResponse(data, req));
});

/** POST /api/v1/consultation/:sessionId/voice-capture/pieces/confirm */
export const confirmVoicePieceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const body = pieceBody.parse(req.body ?? {});
  const data = await confirmPiece({
    sessionId,
    doctorId: doctorId(req),
    ...body,
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});

/** POST /api/v1/consultation/:sessionId/voice-capture/finish */
export const finishVoiceCaptureHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const data = await finishCapture({
    sessionId,
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});

/** PUT /api/v1/consultation/:sessionId/voice-capture/keep (bvr-13) */
export const setVoiceKeepChoiceHandler = asyncHandler(async (req: Request, res: Response) => {
  const { sessionId } = sessionParam.parse(req.params);
  const { keep } = keepBody.parse(req.body ?? {});
  const data = await setKeepChoice({
    sessionId,
    doctorId: doctorId(req),
    keep,
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});
