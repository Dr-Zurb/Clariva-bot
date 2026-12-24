/**
 * Social cards (soc-03, soc-05). Validate, then the service.
 */

import { Request, Response } from 'express';
import { sendSocialCardNow } from '../services/social-card-publish-service';
import { z } from 'zod';
import { logger } from '../config/logger';
import { asyncHandler } from '../utils/async-handler';
import { successResponse } from '../utils/response';
import { getRegistrationLine } from '../services/social-registration-line-service';
import { UnauthorizedError } from '../utils/errors';
import {
  addSocialCardFrame,
  addSocialCardScrap,
  attachSocialCardFile,
  createSocialCard,
  createSocialCardFileUpload,
  createSocialCardUpload,
  deleteSocialCard,
  duplicateSocialCard,
  getSocialCardFileUrl,
  getSocialCardFrameUrl,
  getSocialCardScrapUrl,
  getSocialPagePath,
  isInstagramPostUrl,
  emptySocialBin,
  listBinnedSocialCards,
  listSocialCards,
  listSocialCardTurns,
  markSocialCardRead,
  addSocialCardTurn,
  updateSocialCardFrameMarks,
  listSocialCardChanges,
  addSocialCardChange,
  sendSocialCardRound,
  listSocialCardTimeline,
  rewordSocialCardChange,
  tickSocialCardChange,
  removeSocialCardChange,
  listSocialColumns,
  orderSocialCardFrames,
  createSocialColumn,
  deleteSocialColumn,
  renameSocialColumn,
  purgeBinnedSocialCard,
  removeSocialCardFile,
  removeSocialCardFrame,
  removeSocialCardScrap,
  restoreSocialCard,
  reuseSocialCard,
  updateSocialCard,
  SOCIAL_CARD_FILE_TYPES,
  type SocialCard,
} from '../services/social-card-service';

const stageSchema = z.enum(['thoughts', 'chosen', 'making', 'ready']);
const formatSchema = z.enum(['post', 'reel', 'story']);

const wordsSchema = z
  .object({
    note: z.string().trim().min(1).max(20000).optional(),
    caption: z.string().trim().min(1).max(2200).optional(),
    altText: z.string().trim().min(1).max(500).optional(),
    firstComment: z.string().trim().min(1).max(500).optional(),
    hook: z.string().trim().min(1).max(300).optional(),
    script: z.string().trim().min(1).max(4000).optional(),
    coverLine: z.string().trim().min(1).max(200).optional(),
    shots: z.array(z.string().trim().min(1).max(200)).max(3).optional(),
    line: z.string().trim().min(1).max(500).optional(),
    location: z.string().trim().min(1).max(200).optional(),
    collaborator: z.string().trim().min(1).max(80).optional(),
    crop: z.enum(['original', 'square', 'portrait', 'landscape']).optional(),
    storyPlace: z.enum(['fill', 'fit']).optional(),
    aiGenerated: z.boolean().optional(),
    shareToFeed: z.boolean().optional(),
    shareToStory: z.boolean().optional(),
    commentsOff: z.boolean().optional(),
    noRegistrationLine: z.boolean().optional(),
    music: z.string().trim().min(1).max(200).optional(),
    stickers: z.string().trim().min(1).max(200).optional(),
    productTag: z.string().trim().min(1).max(200).optional(),
    byHand: z.boolean().optional(),
    handNote: z.string().trim().min(1).max(500).optional(),
    brief: z.string().trim().min(1).max(2000).optional(),
  })
  .strict();

export const createSocialCardSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    stage: stageSchema.optional(),
    format: formatSchema.nullable().optional(),
    topic: z.string().trim().min(1).max(80).nullable().optional(),
    words: wordsSchema.optional(),
    filePath: z.string().trim().min(1).max(300).optional(),
    sourceUrl: z.string().trim().max(500).nullable().optional(),
    links: z
      .array(z.object({ id: z.string().trim().min(1).max(500), url: z.string().trim().max(500) }))
      .optional(),
    columnId: z.string().uuid().optional(),
  })
  .strict()
  .refine((body) => body.stage !== 'ready' || Boolean(body.filePath), {
    message: 'Ready needs a file',
  });

export const updateSocialCardSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    stage: stageSchema.optional(),
    format: formatSchema.nullable().optional(),
    topic: z.string().trim().min(1).max(80).nullable().optional(),
    words: wordsSchema.optional(),
    sourceUrl: z.string().trim().max(500).nullable().optional(),
    links: z
      .array(z.object({ id: z.string().trim().min(1).max(500), url: z.string().trim().max(500) }))
      .optional(),
    scheduledAt: z.string().datetime({ offset: true }).nullable().optional(),
    makeAt: z.string().datetime({ offset: true }).nullable().optional(),
    editorStaffId: z.string().uuid().nullable().optional(),
    postNow: z.literal(true).optional(),
    instagramUrl: z
      .string()
      .trim()
      .max(500)
      .refine(isInstagramPostUrl, { message: 'Paste an Instagram post link' })
      .optional(),
    manualPosted: z.literal(true).optional(),
    columnId: z.string().uuid().optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: 'No fields to update',
  })
  .refine((body) => body.instagramUrl === undefined || Object.keys(body).length === 1, {
    message: 'Paste the link on its own',
  })
  .refine((body) => body.manualPosted === undefined || Object.keys(body).length === 1, {
    message: 'Mark it posted on its own',
  });

const turnMs = z.number().int().nonnegative();

const turnMarkSchema = z
  .object({
    atMs: turnMs,
    endMs: turnMs.nullable(),
    atIndex: z.number().int().nonnegative(),
  })
  .strict()
  .refine((mark) => mark.endMs == null || mark.endMs > mark.atMs, {
    message: 'The end is after the start',
  });

const stillUnit = z.number().min(0).max(1);

const stillColor = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const stillWeight = z.enum(['thin', 'medium', 'thick']).optional();
const stillBy = z.enum(['doctor', 'editor']).optional();

const stillPointSchema = z
  .object({
    x: stillUnit,
    y: stillUnit,
  })
  .strict();

const stillArrowMarkSchema = z
  .object({
    type: z.literal('arrow'),
    color: stillColor,
    x1: stillUnit,
    y1: stillUnit,
    x2: stillUnit,
    y2: stillUnit,
    head: z.boolean(),
    weight: stillWeight,
    by: stillBy,
  })
  .strict();

const stillShapeFields = {
  color: stillColor,
  x: stillUnit,
  y: stillUnit,
  w: z.number().positive().max(1),
  h: z.number().positive().max(1),
  weight: stillWeight,
  by: stillBy,
};

const stillCircleMarkSchema = z
  .object({
    type: z.literal('circle'),
    ...stillShapeFields,
  })
  .strict();

const stillBoxMarkSchema = z
  .object({
    type: z.literal('box'),
    ...stillShapeFields,
  })
  .strict();

const stillRoundMarkSchema = z
  .object({
    type: z.literal('round'),
    ...stillShapeFields,
  })
  .strict();

const stillTriangleMarkSchema = z
  .object({
    type: z.literal('triangle'),
    ...stillShapeFields,
  })
  .strict();

const stillHighlightMarkSchema = z
  .object({
    type: z.literal('highlight'),
    color: stillColor,
    x: stillUnit,
    y: stillUnit,
    w: z.number().positive().max(1),
    h: z.number().positive().max(1),
    by: stillBy,
  })
  .strict();

const stillPenMarkSchema = z
  .object({
    type: z.literal('pen'),
    color: stillColor,
    weight: stillWeight,
    points: z.array(stillPointSchema).min(2).max(80),
    by: stillBy,
  })
  .strict();

const stillTextMarkSchema = z
  .object({
    type: z.literal('text'),
    color: stillColor,
    x: stillUnit,
    y: stillUnit,
    size: z.number().min(0.01).max(0.2),
    text: z.string().trim().min(1).max(2000),
    angle: z.number().min(-180).max(180).optional(),
    bold: z.boolean().optional(),
    highlight: z.boolean().optional(),
    by: stillBy,
  })
  .strict();

const stillMarksSchema = z
  .object({
    marks: z
      .array(
        z.discriminatedUnion('type', [
          stillArrowMarkSchema,
          stillCircleMarkSchema,
          stillBoxMarkSchema,
          stillRoundMarkSchema,
          stillTriangleMarkSchema,
          stillHighlightMarkSchema,
          stillPenMarkSchema,
          stillTextMarkSchema,
        ])
      )
      .min(1)
      .max(30),
  })
  .strict();

export const frameMarksSchema = z
  .object({
    index: z.number().int().min(0).max(5).optional(),
    stillMarks: stillMarksSchema.nullable(),
  })
  .strict();

export const turnParamsSchema = z.object({
  id: z.string().uuid(),
  turnId: z.string().uuid(),
});

const changeTextSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((value) => !/[\r\n]/.test(value), 'Keep a change on one line');

export const addSocialCardChangeSchema = z
  .object({
    text: changeTextSchema,
    turnId: z.string().uuid().optional(),
  })
  .strict();

export const sendSocialCardRoundSchema = z
  .object({
    extra: z.literal(true).optional(),
  })
  .strict();

export const patchSocialCardChangeSchema = z.union([
  z.object({ text: changeTextSchema }).strict(),
  z.object({ done: z.boolean() }).strict(),
]);

export const changeParamsSchema = z.object({
  id: z.string().uuid(),
  changeId: z.string().uuid(),
});

const stillFrameSchema = z
  .object({
    stillPath: z.string().trim().min(1).max(500),
    stillMs: turnMs,
    stillMarks: stillMarksSchema.nullable().optional(),
  })
  .strict();

export const socialCardTurnSchema = z
  .object({
    text: z.string().trim().min(1).max(500),
    atMs: turnMs.nullable().optional(),
    endMs: turnMs.nullable().optional(),
    atIndex: z.number().int().nonnegative().nullable().optional(),
    marks: z.array(turnMarkSchema).min(1).max(20).optional(),
    scrapId: z.string().uuid().nullable().optional(),
    stillPath: z.string().trim().min(1).max(500).nullable().optional(),
    stillMs: turnMs.nullable().optional(),
    stillMarks: stillMarksSchema.nullable().optional(),
    stills: z.array(stillFrameSchema).min(1).max(6).optional(),
    writer: z.literal('doctor').optional(),
  })
  .strict()
  .refine((body) => body.endMs == null || (body.atMs != null && body.endMs > body.atMs), {
    message: 'The end is after the start',
  })
  .refine(
    (body) => body.atIndex == null || (body.atMs != null && body.atIndex <= body.text.length),
    {
      message: 'The time sits inside the message',
    }
  )
  .refine(
    (body) => body.marks == null || body.marks.every((mark) => mark.atIndex <= body.text.length),
    { message: 'The time sits inside the message' }
  )
  .refine(
    (body) =>
      body.stillPath == null ||
      body.stillMs != null ||
      body.atMs != null ||
      (body.marks?.length ?? 0) > 0,
    { message: 'A still needs a moment' }
  )
  .refine(
    (body) =>
      body.stillPath != null ||
      body.stills != null ||
      (body.stillMs == null && body.stillMarks == null),
    {
      message: 'The marks belong on a frame',
    }
  );

export const socialCardUploadSchema = z
  .object({
    contentType: z.enum(SOCIAL_CARD_FILE_TYPES, {
      error: 'Use a photo, a video, audio, or a document',
    }),
  })
  .strict();

export const attachSocialCardFileSchema = z
  .object({
    path: z.string().trim().min(1).max(300),
  })
  .strict();

const idSchema = z.object({
  id: z.string().uuid(),
});

export const turnsAfterSchema = z.object({
  after: z.string().datetime({ offset: true }).optional(),
});

export const readAtSchema = z.object({
  at: z.string().datetime({ offset: true }),
});

function getUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

function presentCard(
  card: SocialCard,
  base: string | null
): Omit<SocialCard, 'linkCode'> & { pagePath: string | null } {
  const { linkCode, ...rest } = card;
  return {
    ...rest,
    pagePath: base && linkCode ? `${base}?c=${linkCode}` : base,
  };
}

async function withPagePath(
  card: SocialCard,
  doctorId: string,
  correlationId: string
): Promise<Omit<SocialCard, 'linkCode'> & { pagePath: string | null }> {
  return presentCard(card, await getSocialPagePath(doctorId, correlationId));
}

export const listSocialCardsHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const [pagePath, cards] = await Promise.all([
    getSocialPagePath(doctorId, correlationId),
    listSocialCards(correlationId, doctorId),
  ]);
  res.status(200).json(
    successResponse(
      { cards: cards.map((card) => presentCard(card, pagePath)) },
      req
    )
  );
});

/** The line the doctor's posts end with. It is the doctor's own record. */
export const getRegistrationLineHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const registration = await getRegistrationLine(doctorId, req.correlationId || 'unknown');
  res.status(200).json(successResponse(registration, req));
});

export const createSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const body = createSocialCardSchema.parse(req.body);
  const card = await withPagePath(
    await createSocialCard(body, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(201).json(successResponse({ card }, req));
});

export const listSocialCardTurnsHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { after } = turnsAfterSchema.parse(req.query);
  const thread = await listSocialCardTurns(id, correlationId, doctorId, after);
  res.status(200).json(successResponse({ turns: thread.turns, reads: thread.reads }, req));
});

export const markSocialCardReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { at } = readAtSchema.parse(req.body ?? {});
  const reads = await markSocialCardRead(id, at, correlationId, doctorId);
  res.status(200).json(successResponse({ reads }, req));
});

export const addSocialCardTurnHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const body = socialCardTurnSchema.parse(req.body);
  const turn = await addSocialCardTurn(id, body, correlationId, doctorId);
  res.status(201).json(successResponse({ turn }, req));
});

export const listSocialCardChangesHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const changes = await listSocialCardChanges(id, correlationId, doctorId);
  res.status(200).json(successResponse({ changes }, req));
});

export const addSocialCardChangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const body = addSocialCardChangeSchema.parse(req.body);
  const change = await addSocialCardChange(id, body.text, body.turnId, correlationId, doctorId);
  res.status(201).json(successResponse({ change }, req));
});

export const sendSocialCardRoundHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const body = sendSocialCardRoundSchema.parse(req.body ?? {});
  const saved = await sendSocialCardRound(id, body.extra === true, correlationId, doctorId);
  const card = await withPagePath(saved, doctorId, correlationId);
  res.status(200).json(successResponse({ card }, req));
});

export const listSocialCardTimelineHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const steps = await listSocialCardTimeline(id, correlationId, doctorId);
  res.status(200).json(successResponse({ steps }, req));
});

export const patchSocialCardChangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, changeId } = changeParamsSchema.parse(req.params);
  const body = patchSocialCardChangeSchema.parse(req.body);
  const change =
    'text' in body
      ? await rewordSocialCardChange(id, changeId, body.text, correlationId, doctorId)
      : await tickSocialCardChange(id, changeId, body.done, correlationId, doctorId);
  res.status(200).json(successResponse({ change }, req));
});

export const removeSocialCardChangeHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, changeId } = changeParamsSchema.parse(req.params);
  await removeSocialCardChange(id, changeId, correlationId, doctorId);
  res.status(200).json(successResponse(null, req));
});

export const updateSocialCardFrameMarksHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, turnId } = turnParamsSchema.parse(req.params);
  const body = frameMarksSchema.parse(req.body);
  const turn = await updateSocialCardFrameMarks(
    id,
    turnId,
    body.index ?? 0,
    body.stillMarks,
    correlationId,
    doctorId
  );
  res.status(200).json(successResponse({ turn }, req));
});

export const updateSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const body = updateSocialCardSchema.parse(req.body);
  const saved = await updateSocialCard(id, body, correlationId, doctorId);
  if (body.postNow) {
    void sendSocialCardNow(id, correlationId).catch((err: unknown) => {
      logger.error(
        { correlationId, err: err instanceof Error ? err.message : String(err) },
        'social card publish: post now failed'
      );
    });
  }
  const card = await withPagePath(saved, doctorId, correlationId);
  res.status(200).json(successResponse({ card }, req));
});

export const listBinnedSocialCardsHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const pagePath = await getSocialPagePath(doctorId, correlationId);
  const cards = (await listBinnedSocialCards(correlationId, doctorId)).map((card) =>
    presentCard(card, pagePath)
  );
  res.status(200).json(successResponse({ cards }, req));
});

export const purgeBinnedSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  await purgeBinnedSocialCard(id, correlationId, doctorId);
  res.status(200).json(successResponse(null, req));
});

export const emptySocialBinHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  await emptySocialBin(correlationId, doctorId);
  res.status(200).json(successResponse(null, req));
});

export const restoreSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const card = await withPagePath(
    await restoreSocialCard(id, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(200).json(successResponse({ card }, req));
});

export const duplicateSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const card = await withPagePath(
    await duplicateSocialCard(id, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(201).json(successResponse({ card }, req));
});

export const deleteSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  await deleteSocialCard(id, correlationId, doctorId);
  res.status(200).json(successResponse(null, req));
});

export const createSocialCardUploadHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { contentType } = socialCardUploadSchema.parse(req.body);
  const upload = await createSocialCardUpload(contentType, correlationId, doctorId);
  res.status(200).json(successResponse(upload, req));
});

export const createSocialCardFileUploadHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const doctorId = getUserId(req);
    const correlationId = req.correlationId || 'unknown';
    const { id } = idSchema.parse(req.params);
    const { contentType } = socialCardUploadSchema.parse(req.body);
    const upload = await createSocialCardFileUpload(id, contentType, correlationId, doctorId);
    res.status(200).json(successResponse(upload, req));
  }
);

const scrapParamsSchema = z.object({
  id: z.string().uuid(),
  scrapId: z.string().uuid(),
});

export const addSocialCardScrapHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { path } = attachSocialCardFileSchema.parse(req.body);
  const scrap = await addSocialCardScrap(id, path, correlationId, doctorId);
  res.status(201).json(successResponse({ scrap }, req));
});

export const removeSocialCardScrapHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, scrapId } = scrapParamsSchema.parse(req.params);
  await removeSocialCardScrap(id, scrapId, correlationId, doctorId);
  res.status(200).json(successResponse(null, req));
});

export const getSocialCardScrapUrlHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, scrapId } = scrapParamsSchema.parse(req.params);
  const file = await getSocialCardScrapUrl(id, scrapId, correlationId, doctorId);
  res.status(200).json(successResponse(file, req));
});

const frameParamsSchema = z.object({
  id: z.string().uuid(),
  frameId: z.string().uuid(),
});

const frameOrderSchema = z
  .object({
    ids: z.array(z.string().trim().min(1).max(80)).min(1).max(10),
  })
  .strict();

export const addSocialCardFrameHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { path } = attachSocialCardFileSchema.parse(req.body);
  const card = await withPagePath(
    await addSocialCardFrame(id, path, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(201).json(successResponse({ card }, req));
});

export const removeSocialCardFrameHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, frameId } = frameParamsSchema.parse(req.params);
  const card = await withPagePath(
    await removeSocialCardFrame(id, frameId, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(200).json(successResponse({ card }, req));
});

export const orderSocialCardFramesHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { ids } = frameOrderSchema.parse(req.body);
  const card = await withPagePath(
    await orderSocialCardFrames(id, ids, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(200).json(successResponse({ card }, req));
});

export const getSocialCardFrameUrlHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id, frameId } = frameParamsSchema.parse(req.params);
  const file = await getSocialCardFrameUrl(id, frameId, correlationId, doctorId);
  res.status(200).json(successResponse(file, req));
});

export const attachSocialCardFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { path } = attachSocialCardFileSchema.parse(req.body);
  const card = await withPagePath(
    await attachSocialCardFile(id, path, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(200).json(successResponse({ card }, req));
});

export const reuseSocialCardHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const card = await withPagePath(
    await reuseSocialCard(id, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(201).json(successResponse({ card }, req));
});

export const removeSocialCardFileHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const card = await withPagePath(
    await removeSocialCardFile(id, correlationId, doctorId),
    doctorId,
    correlationId
  );
  res.status(200).json(successResponse({ card }, req));
});

const columnNameSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
  })
  .strict();

export const listSocialColumnsHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const columns = await listSocialColumns(correlationId, doctorId);
  res.status(200).json(successResponse({ columns }, req));
});

export const createSocialColumnHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { name } = columnNameSchema.parse(req.body);
  const column = await createSocialColumn(name, correlationId, doctorId);
  res.status(201).json(successResponse({ column }, req));
});

export const renameSocialColumnHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const { name } = columnNameSchema.parse(req.body);
  const column = await renameSocialColumn(id, name, correlationId, doctorId);
  res.status(200).json(successResponse({ column }, req));
});

export const deleteSocialColumnHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  await deleteSocialColumn(id, correlationId, doctorId);
  res.status(200).json(successResponse(null, req));
});

export const getSocialCardFileUrlHandler = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = getUserId(req);
  const correlationId = req.correlationId || 'unknown';
  const { id } = idSchema.parse(req.params);
  const file = await getSocialCardFileUrl(id, correlationId, doctorId);
  res.status(200).json(successResponse(file, req));
});
