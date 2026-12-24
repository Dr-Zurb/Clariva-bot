/**
 * Help requests, the clinic's side. The doctor and the front desk.
 *
 * GET  /api/v1/support/requests
 * POST /api/v1/support/requests
 * POST /api/v1/support/requests/read
 * POST /api/v1/support/requests/:id/messages
 * PUT  /api/v1/support/requests/:id/photo
 * POST /api/v1/support/crashes
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import { requireResolvedDoctor } from '../middleware/resolve-acting-doctor';
import {
  addToSupportRequest,
  listOwnSupportRequests,
  markSupportRepliesRead,
  recordAppCrash,
  saveSupportPhoto,
  sendSupportRequest,
} from '../services/support-request-service';
import { SUPPORT_KINDS, SUPPORT_URGENCIES, type SupportSender } from '../types/support';
import { asyncHandler } from '../utils/async-handler';
import { ValidationError } from '../utils/errors';
import { successResponse } from '../utils/response';

export const SUPPORT_TEXT_MAX = 4000;

const textSchema = z.string().trim().min(1, 'Write what happened first').max(SUPPORT_TEXT_MAX);
/** A screen's name from the app's own list. Nothing like an address or an id. */
const screenSchema = z.string().regex(/^[\p{L}\d &:→'().,/-]{1,80}$/u);
const versionSchema = z.string().regex(/^[\w.-]{1,40}$/);

const requestSchema = z
  .object({
    id: z.string().uuid(),
    kind: z.enum(SUPPORT_KINDS),
    urgency: z.enum(SUPPORT_URGENCIES),
    text: textSchema,
    screen: screenSchema,
    device: z.string().trim().min(1).max(120),
    version: versionSchema,
  })
  .refine(({ kind, urgency }) => kind === 'problem' || urgency === 'normal', {
    message: 'Only something that is not working can be urgent',
    path: ['urgency'],
  });
export const messageSchema = z.object({ id: z.string().uuid(), text: textSchema });
export const idSchema = z.object({ id: z.string().uuid() });
/** Each part is held to a shape a patient's details cannot fit through. */
const crashSchema = z.object({
  screen: screenSchema,
  kind: z.string().regex(/^[A-Za-z]{1,60}$/),
  place: z
    .string()
    .max(300)
    .regex(/^(digest:[\w@]{1,40}|_next\/[\w./()[\]%@-]+:\d{1,7}:\d{1,7})$/)
    .nullable(),
  version: versionSchema,
});

function senderOf(req: Request): SupportSender {
  const { doctorId, actorId } = requireResolvedDoctor(req);
  return { doctorId, userId: actorId, fromDesk: req.actorKind === 'staff' };
}

const requestId = (req: Request): string => req.correlationId || 'unknown';

function send(req: Request, res: Response, data: object, status = 200): void {
  res.set('Cache-Control', 'private, no-store');
  res.status(status).json(successResponse(data, req));
}

export const listSupportRequestsHandler = asyncHandler(async (req: Request, res: Response) => {
  send(req, res, await listOwnSupportRequests(senderOf(req), requestId(req)));
});

export const sendSupportRequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const sender = senderOf(req);
  const request = requestSchema.parse(req.body);
  send(req, res, { request: await sendSupportRequest(request, sender, requestId(req)) }, 201);
});

export const readSupportRepliesHandler = asyncHandler(async (req: Request, res: Response) => {
  send(req, res, await markSupportRepliesRead(senderOf(req), requestId(req)));
});

export const addToSupportRequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const sender = senderOf(req);
  const { id } = idSchema.parse(req.params);
  const message = messageSchema.parse(req.body);
  send(req, res, { request: await addToSupportRequest(id, message, sender, requestId(req)) });
});

/** The body is the photo itself. */
export const saveSupportPhotoHandler = asyncHandler(async (req: Request, res: Response) => {
  const sender = senderOf(req);
  const { id } = idSchema.parse(req.params);
  if (!Buffer.isBuffer(req.body)) {
    throw new ValidationError('That is not a picture. Use a JPEG, PNG or WebP.');
  }
  await saveSupportPhoto(id, req.body, sender, requestId(req));
  send(req, res, { saved: true });
});

export const recordAppCrashHandler = asyncHandler(async (req: Request, res: Response) => {
  senderOf(req);
  await recordAppCrash(crashSchema.parse(req.body), requestId(req));
  send(req, res, { recorded: true }, 201);
});
