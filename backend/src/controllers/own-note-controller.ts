/**
 * My notes controller. The pages a doctor writes for themselves.
 *
 * POST   /api/v1/doctors/me/own-notes/open
 * POST   /api/v1/doctors/me/own-notes/pages
 * GET    /api/v1/doctors/me/own-notes/pages/:id
 * PATCH  /api/v1/doctors/me/own-notes/pages/:id
 * DELETE /api/v1/doctors/me/own-notes/pages/:id
 * POST   /api/v1/doctors/me/own-notes/pages/:id/lines
 * PUT    /api/v1/doctors/me/own-notes/pictures/:id
 * GET    /api/v1/doctors/me/own-notes/pictures/:id
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { linkToNotePicture, saveNotePicture } from '../services/own-note-picture-service';
import {
  appendNoteLines,
  createNotePage,
  deleteNotePage,
  getNotePage,
  NOTE_LINES_MAX,
  NOTE_MARKS_MAX,
  NOTE_TEXT_MAX,
  NOTE_TITLE_MAX,
  openOwnNotes,
  updateNotePage,
} from '../services/own-note-service';
import { NOTE_LINE_KINDS, NOTE_MARK_KINDS } from '../types/own-note';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError, ValidationError } from '../utils/errors';
import { successResponse } from '../utils/response';

const titleSchema = z.string().trim().max(NOTE_TITLE_MAX);
const markSchema = z
  .object({
    kind: z.enum(NOTE_MARK_KINDS),
    from: z.number().int().min(0),
    to: z.number().int(),
    // Nothing that could run when pressed, such as javascript:.
    href: z
      .string()
      .max(2000)
      .regex(/^(https?:\/\/|mailto:|tel:)/i)
      .optional(),
  })
  .refine((mark) => mark.from < mark.to, { message: 'A style needs some text' })
  .refine((mark) => (mark.kind === 'link') === (mark.href !== undefined), {
    message: 'A link, and only a link, needs an address',
  });
const pixels = z.number().int().min(1).max(10_000);
const lineSchema = z
  .object({
    id: z.string().uuid(),
    kind: z.enum(NOTE_LINE_KINDS),
    text: z.string().max(NOTE_TEXT_MAX),
    done: z.boolean(),
    indent: z.number().int().min(1).max(4).optional(),
    marks: z.array(markSchema).min(1).max(NOTE_MARKS_MAX).optional(),
    picture: z.object({ id: z.string().uuid(), width: pixels, height: pixels }).optional(),
  })
  .refine((line) => (line.marks ?? []).every(({ to }) => to <= line.text.length), {
    message: 'A style goes past the end of the line',
  })
  .refine((line) => (line.kind === 'picture') === (line.picture !== undefined), {
    message: 'A picture line, and only that, needs a picture',
  });

const isRealDay = (day: string): boolean => {
  const date = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
};
const openSchema = z.object({
  today: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isRealDay, { message: 'Not a real date' }),
});
const linesSchema = z.array(lineSchema).max(NOTE_LINES_MAX);
const createSchema = z
  .object({ id: z.string().uuid(), title: titleSchema, lines: linesSchema })
  .refine((page) => page.title !== '' || page.lines.length > 0, {
    message: 'Give the page a name or write on it first',
  });
const updateSchema = z
  .object({
    version: z.number().int().positive(),
    title: titleSchema.optional(),
    lines: linesSchema.optional(),
  })
  .refine((change) => change.title !== undefined || change.lines !== undefined, {
    message: 'Nothing to change',
  });
const appendSchema = z.object({ lines: linesSchema.min(1) });
const paramsSchema = z.object({ id: z.string().uuid() });

function doctorId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

function requestId(req: Request): string {
  return req.correlationId || 'unknown';
}

function send(req: Request, res: Response, data: object, status = 200): void {
  res.set('Cache-Control', 'private, no-store');
  res.status(status).json(successResponse(data, req));
}

export const openOwnNotesHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { today } = openSchema.parse(req.body);
  send(req, res, await openOwnNotes(userId, today, requestId(req)));
});

export const createNotePageHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const page = createSchema.parse(req.body);
  send(req, res, { page: await createNotePage(userId, page, requestId(req)) }, 201);
});

export const getNotePageHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  send(req, res, { page: await getNotePage(id, userId, requestId(req)) });
});

export const updateNotePageHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  const change = updateSchema.parse(req.body);
  send(req, res, { page: await updateNotePage(id, userId, change, requestId(req)) });
});

export const appendNoteLinesHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  const { lines } = appendSchema.parse(req.body);
  send(req, res, { page: await appendNoteLines(id, userId, lines, requestId(req)) });
});

export const deleteNotePageHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  await deleteNotePage(id, userId, requestId(req));
  send(req, res, { deleted: true });
});

/** The body is the picture itself. */
export const saveNotePictureHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  if (!Buffer.isBuffer(req.body)) {
    throw new ValidationError('That is not a picture. Use a JPEG, PNG or WebP.');
  }
  await saveNotePicture(id, userId, req.body, requestId(req));
  send(req, res, { saved: true });
});

export const linkToNotePictureHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  send(req, res, { url: await linkToNotePicture(id, userId, requestId(req)) });
});
