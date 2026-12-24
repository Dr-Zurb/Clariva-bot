/**
 * Halo Sense routes. Zod runs here. The service holds the rules.
 * Staff and editor logins are refused by authenticateToken. These routes do not opt in.
 */

import { Request, Response } from 'express';
import { z } from 'zod';

import { env } from '../config/env';
import { acceptsEventStream } from '../middleware/compress-filter';
import { answerHaloSense } from '../services/liora/answer';
import { writeHaloSenseStream } from '../services/liora/stream';
import { agreeHaloSense, haloSenseStatus, withdrawHaloSense } from '../services/liora/ask';
import { suggestIdeaTitles } from '../services/liora/idea-titles';
import {
  IDEA_AVOID_MAX,
  IDEA_STEER_LIMIT,
  IDEA_TITLE_COUNT_MAX,
  IDEA_TITLE_LIMIT,
  ideaTitleCountFromQuestion,
} from '../services/liora/skills/idea-titles';
import {
  addHaloSenseNote,
  clearHaloSenseNotes,
  deleteHaloSenseNote,
  editHaloSenseNote,
  HALO_SENSE_NOTE_LIMIT,
  listHaloSenseNotes,
} from '../services/liora/notes';
import {
  clearHaloSenseRating,
  HALO_SENSE_RATE_MODEL,
  HALO_SENSE_RATE_PAGES,
  HALO_SENSE_RATE_SKILLS,
  setHaloSenseRating,
} from '../services/liora/ratings';
import {
  clearHaloSenseProfile,
  getHaloSenseProfile,
  HALO_SENSE_CITY_LIMIT,
  HALO_SENSE_CLAIM_COUNT,
  HALO_SENSE_CLAIM_LIMIT,
  HALO_SENSE_LANGUAGE_COUNT,
  HALO_SENSE_LANGUAGE_LIMIT,
  patchHaloSenseProfile,
} from '../services/liora/profile';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

const messageSchema = z.object({
  role: z.enum(['doctor', 'assistant']),
  text: z.string().max(2000),
});

export const askBodySchema = z.object({
  question: z.string().trim().min(1).max(2000),
  pageKey: z.string().trim().min(1).max(200),
  pageSummary: z.string().max(500).optional(),
  appointmentId: z.string().uuid().optional(),
  patientId: z.string().uuid().optional(),
  draft: z.string().max(8000).optional(),
  earlier: z.array(messageSchema).max(20).optional(),
  titles: z.array(z.string().trim().min(1).max(IDEA_TITLE_LIMIT)).max(IDEA_AVOID_MAX).optional(),
  shown: z.array(z.string().trim().min(1).max(IDEA_TITLE_LIMIT)).max(IDEA_AVOID_MAX).optional(),
});

function profileLine(limit: number): z.ZodString {
  return z.string().trim().min(1).max(limit);
}

export const profilePatchSchema = z
  .object({
    city: z.union([z.string().trim().max(HALO_SENSE_CITY_LIMIT), z.null()]).optional(),
    languages: z.array(profileLine(HALO_SENSE_LANGUAGE_LIMIT)).max(HALO_SENSE_LANGUAGE_COUNT).optional(),
    claims: z.array(profileLine(HALO_SENSE_CLAIM_LIMIT)).max(HALO_SENSE_CLAIM_COUNT).optional(),
  })
  .strict()
  .refine(
    (body) => body.city !== undefined || body.languages !== undefined || body.claims !== undefined,
    { message: 'Nothing to update' }
  );

function doctorId(req: Request): string {
  const id = req.user?.id;
  if (!id) throw new UnauthorizedError();
  return id;
}

export const lioraStatus = asyncHandler(async (req: Request, res: Response) => {
  const data = await haloSenseStatus(doctorId(req), undefined, req.correlationId);
  res.status(200).json(successResponse(data, req));
});

export const lioraAgree = asyncHandler(async (req: Request, res: Response) => {
  const data = await agreeHaloSense(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const lioraWithdraw = asyncHandler(async (req: Request, res: Response) => {
  const data = await withdrawHaloSense(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const lioraAsk = asyncHandler(async (req: Request, res: Response) => {
  const body = askBodySchema.parse(req.body);
  const earlierLimit = env.LIORA_EARLIER_MESSAGES;
  const input = {
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
    question: body.question,
    pageKey: body.pageKey,
    pageSummary: body.pageSummary,
    earlier: (body.earlier ?? []).slice(-earlierLimit),
    avoid: body.titles,
    shown: body.shown,
    appointmentId: body.appointmentId,
    patientId: body.patientId,
    draft: body.draft,
  };
  if (!acceptsEventStream(req.headers.accept)) {
    const data = await answerHaloSense(input);
    res.status(200).json(successResponse(data, req));
    return;
  }
  await writeHaloSenseStream(res, input);
});

export const lioraProfile = asyncHandler(async (req: Request, res: Response) => {
  const data = await getHaloSenseProfile(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const lioraProfileUpdate = asyncHandler(async (req: Request, res: Response) => {
  const body = profilePatchSchema.parse(req.body);
  const data = await patchHaloSenseProfile(doctorId(req), body);
  res.status(200).json(successResponse(data, req));
});

export const lioraProfileClear = asyncHandler(async (req: Request, res: Response) => {
  const data = await clearHaloSenseProfile(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

const noteBodySchema = z
  .object({
    text: z.string().trim().min(1).max(HALO_SENSE_NOTE_LIMIT),
  })
  .strict();

function noteId(req: Request): string {
  const raw = req.params.id;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return z.string().uuid().parse(value);
}

export const lioraNotes = asyncHandler(async (req: Request, res: Response) => {
  const data = await listHaloSenseNotes(doctorId(req));
  res.status(200).json(successResponse(data, req));
});

export const lioraNoteAdd = asyncHandler(async (req: Request, res: Response) => {
  const body = noteBodySchema.parse(req.body);
  const data = await addHaloSenseNote({
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
    text: body.text,
  });
  res.status(200).json(successResponse(data, req));
});

export const lioraNoteEdit = asyncHandler(async (req: Request, res: Response) => {
  const body = noteBodySchema.parse(req.body);
  const data = await editHaloSenseNote({
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
    id: noteId(req),
    text: body.text,
  });
  res.status(200).json(successResponse(data, req));
});

export const lioraNoteDelete = asyncHandler(async (req: Request, res: Response) => {
  const data = await deleteHaloSenseNote({
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
    id: noteId(req),
  });
  res.status(200).json(successResponse(data, req));
});

export const lioraNotesClear = asyncHandler(async (req: Request, res: Response) => {
  const data = await clearHaloSenseNotes({
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
  });
  res.status(200).json(successResponse(data, req));
});

export const ratingBodySchema = z
  .object({
    id: z.string().uuid(),
    skill: z.enum(HALO_SENSE_RATE_SKILLS),
    model: z.string().regex(HALO_SENSE_RATE_MODEL),
    pageKind: z.enum(HALO_SENSE_RATE_PAGES),
    rating: z.enum(['up', 'down']),
  })
  .strict();

export const lioraRatingSet = asyncHandler(async (req: Request, res: Response) => {
  const body = ratingBodySchema.parse(req.body);
  const data = await setHaloSenseRating({ doctorId: doctorId(req), ...body });
  res.status(200).json(successResponse(data, req));
});

export const lioraRatingClear = asyncHandler(async (req: Request, res: Response) => {
  const data = await clearHaloSenseRating({ doctorId: doctorId(req), id: noteId(req) });
  res.status(200).json(successResponse(data, req));
});

export const ideaTitlesSchema = z
  .object({
    count: z.number().int().min(1).max(IDEA_TITLE_COUNT_MAX).optional(),
    steer: z.string().trim().max(IDEA_STEER_LIMIT).optional(),
    titles: z.array(z.string().trim().min(1).max(IDEA_TITLE_LIMIT)).max(IDEA_AVOID_MAX).optional(),
    question: z.string().trim().min(1).max(2000).optional(),
    earlier: z.array(messageSchema).max(20).optional(),
  })
  .strict()
  .refine((body) => body.count !== undefined || Boolean(body.question), { message: 'Nothing to ask' });

export const lioraIdeaTitles = asyncHandler(async (req: Request, res: Response) => {
  const body = ideaTitlesSchema.parse(req.body);
  const aim = body.question
    ? ideaTitleCountFromQuestion(body.question)
    : { count: body.count as number, capped: false };
  const data = await suggestIdeaTitles({
    doctorId: doctorId(req),
    correlationId: req.correlationId || 'unknown',
    count: aim.count,
    capped: aim.capped,
    steer: body.steer ?? '',
    avoid: body.titles ?? [],
    question: body.question,
    earlier: (body.earlier ?? []).slice(-env.LIORA_EARLIER_MESSAGES),
  });
  res.status(200).json(successResponse(data, req));
});
