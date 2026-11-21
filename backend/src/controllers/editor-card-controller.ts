/**
 * Cards handed to the signed-in editor.
 * The editor can read and write the review, and replace the file on that card.
 * The note is not on this page. Mark ready stays with the doctor.
 */

import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  addSocialCardChangeSchema,
  changeParamsSchema,
  frameMarksSchema,
  patchSocialCardChangeSchema,
  readAtSchema,
  socialCardTurnSchema,
  turnParamsSchema,
  turnsAfterSchema,
} from './social-card-controller';
import {
  addEditorCardChange,
  addEditorCardTurn,
  listEditorCardChanges,
  removeEditorCardChange,
  rewordEditorCardChange,
  tickEditorCardChange,
  updateEditorCardFrameMarks,
  attachEditorCardFile,
  createEditorCardFileUpload,
  createEditorCardStillUpload,
  getEditorCard,
  saveEditorCard,
  getEditorCardFileUrl,
  getEditorCardFrameUrl,
  getEditorCardScrapUrl,
  listEditorCardTurns,
  listEditorCards,
  listEditorCardTimeline,
  markEditorCardRead,
} from '../services/social-card-service';
import { updateOwnEditorRounds } from '../services/clinic-staff-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError, ValidationError } from '../utils/errors';
import { successResponse } from '../utils/response';

const cardParams = z.object({ id: z.string().uuid() });
const scrapParams = z.object({ id: z.string().uuid(), scrapId: z.string().uuid() });
const frameParams = z.object({ id: z.string().uuid(), frameId: z.string().uuid() });
const editorStillSchema = z.object({ contentType: z.literal('image/jpeg') }).strict();
const EDITOR_CUT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
] as const;
const editorFileUploadSchema = z
  .object({
    contentType: z.enum(EDITOR_CUT_TYPES, {
      error: 'Use a JPEG, PNG, WebP, MP4, or MOV',
    }),
  })
  .strict();
const editorFileAttachSchema = z
  .object({
    path: z.string().trim().min(1).max(300),
  })
  .strict();
const editorDraftSchema = z
  .object({
    hook: z.string().max(2000).optional(),
    script: z.string().max(8000).optional(),
    caption: z.string().max(2200).optional(),
    line: z.string().max(2000).optional(),
    scheduledAt: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .refine(
    (body) =>
      body.hook !== undefined ||
      body.script !== undefined ||
      body.caption !== undefined ||
      body.line !== undefined ||
      body.scheduledAt !== undefined,
    { message: 'Nothing to update' }
  );

export const editorSettingsSchema = z
  .object({
    roundsIncluded: z.union([z.null(), z.number().int().min(1).max(10)]),
  })
  .strict();

function editorUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

export const patchEditorSettingsHandler = asyncHandler(async (req: Request, res: Response) => {
  const body = editorSettingsSchema.parse(req.body ?? {});
  const roundsIncluded = await updateOwnEditorRounds(
    editorUserId(req),
    body.roundsIncluded,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse({ roundsIncluded }, req));
});

export const listEditorCardsHandler = asyncHandler(async (req: Request, res: Response) => {
  const cards = await listEditorCards(editorUserId(req), req.correlationId || 'unknown');
  res.status(200).json(successResponse({ cards }, req));
});

export const listEditorTimelineHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const steps = await listEditorCardTimeline(
    editorUserId(req),
    id,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse({ steps }, req));
});

export const getEditorCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const card = await getEditorCard(editorUserId(req), id, req.correlationId || 'unknown');
  res.status(200).json(successResponse({ card }, req));
});

export const getEditorCardFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const file = await getEditorCardFileUrl(editorUserId(req), id, req.correlationId || 'unknown');
  res.status(200).json(successResponse(file, req));
});

export const getEditorCardScrapHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id, scrapId } = scrapParams.parse(req.params);
  const file = await getEditorCardScrapUrl(
    editorUserId(req),
    id,
    scrapId,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse(file, req));
});

export const getEditorCardFrameHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id, frameId } = frameParams.parse(req.params);
  const file = await getEditorCardFrameUrl(
    editorUserId(req),
    id,
    frameId,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse(file, req));
});

export const listEditorTurnsHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const { after } = turnsAfterSchema.parse(req.query);
  const thread = await listEditorCardTurns(
    editorUserId(req),
    id,
    req.correlationId || 'unknown',
    after
  );
  res.status(200).json(successResponse({ turns: thread.turns, reads: thread.reads }, req));
});

export const markEditorReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const { at } = readAtSchema.parse(req.body ?? {});
  const reads = await markEditorCardRead(
    editorUserId(req),
    id,
    at,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse({ reads }, req));
});

export const addEditorTurnHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const body = socialCardTurnSchema.parse(req.body);
  if (body.writer != null) throw new ValidationError('Only the editor can write');
  const turn = await addEditorCardTurn(
    editorUserId(req),
    id,
    body,
    req.correlationId || 'unknown'
  );
  res.status(201).json(successResponse({ turn }, req));
});

export const listEditorChangesHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const changes = await listEditorCardChanges(
    editorUserId(req),
    id,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse({ changes }, req));
});

export const addEditorChangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const body = addSocialCardChangeSchema.parse(req.body);
  const change = await addEditorCardChange(
    editorUserId(req),
    id,
    body.text,
    body.turnId,
    req.correlationId || 'unknown'
  );
  res.status(201).json(successResponse({ change }, req));
});

export const patchEditorChangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id, changeId } = changeParamsSchema.parse(req.params);
  const body = patchSocialCardChangeSchema.parse(req.body);
  const change =
    'text' in body
      ? await rewordEditorCardChange(
          editorUserId(req),
          id,
          changeId,
          body.text,
          req.correlationId || 'unknown'
        )
      : await tickEditorCardChange(
          editorUserId(req),
          id,
          changeId,
          body.done,
          req.correlationId || 'unknown'
        );
  res.status(200).json(successResponse({ change }, req));
});

export const removeEditorChangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id, changeId } = changeParamsSchema.parse(req.params);
  await removeEditorCardChange(editorUserId(req), id, changeId, req.correlationId || 'unknown');
  res.status(200).json(successResponse(null, req));
});

export const updateEditorFrameMarksHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id, turnId } = turnParamsSchema.parse(req.params);
  const body = frameMarksSchema.parse(req.body);
  const turn = await updateEditorCardFrameMarks(
    editorUserId(req),
    id,
    turnId,
    body.index ?? 0,
    body.stillMarks,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse({ turn }, req));
});

export const uploadEditorFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const { contentType } = editorFileUploadSchema.parse(req.body);
  const upload = await createEditorCardFileUpload(
    editorUserId(req),
    id,
    contentType,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse(upload, req));
});

export const attachEditorFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const { path } = editorFileAttachSchema.parse(req.body);
  const card = await attachEditorCardFile(
    editorUserId(req),
    id,
    path,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse({ card }, req));
});

export const saveEditorCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const body = editorDraftSchema.parse(req.body);
  const card = await saveEditorCard(editorUserId(req), id, body, req.correlationId || 'unknown');
  res.status(200).json(successResponse({ card }, req));
});

export const uploadEditorStillHandler = asyncHandler(async (req: Request, res: Response) => {
  const { id } = cardParams.parse(req.params);
  const { contentType } = editorStillSchema.parse(req.body);
  const upload = await createEditorCardStillUpload(
    editorUserId(req),
    id,
    contentType,
    req.correlationId || 'unknown'
  );
  res.status(200).json(successResponse(upload, req));
});
