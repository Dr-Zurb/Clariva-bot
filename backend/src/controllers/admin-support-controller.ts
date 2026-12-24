/**
 * Help requests, the Axolem team's side. An admin's own sign-in only.
 *
 * GET  /api/v1/admin/support?view=open|done
 * POST /api/v1/admin/support/requests/:id/open
 * POST /api/v1/admin/support/requests/:id/messages
 * PUT  /api/v1/admin/support/requests/:id/done
 * PUT  /api/v1/admin/support/requests/:id/bug
 * PUT  /api/v1/admin/support/bugs/:id/fixed
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import {
  answerSupportRequest,
  listSupportDesk,
  openSupportRequest,
  setSupportBugFixed,
  setSupportRequestBug,
  setSupportRequestDone,
} from '../services/support-desk-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';
import { idSchema, messageSchema } from './support-controller';

const viewSchema = z.object({ view: z.enum(['open', 'done']).default('open') });
const doneSchema = z.object({ done: z.boolean() });
const fixedSchema = z.object({ fixed: z.boolean() });
const bugSchema = z.union([
  z.object({ bugId: z.string().uuid().nullable() }).strict(),
  z
    .object({
      title: z.string().trim().min(1).max(160),
      details: z.string().trim().max(2000).default(''),
    })
    .strict(),
]);

function adminId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

const requestId = (req: Request): string => req.correlationId || 'unknown';

function send(req: Request, res: Response, data: object): void {
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse(data, req));
}

export const listSupportDeskHandler = asyncHandler(async (req: Request, res: Response) => {
  const admin = adminId(req);
  const { view } = viewSchema.parse(req.query);
  send(req, res, await listSupportDesk(view, admin, requestId(req)));
});

export const openSupportRequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const admin = adminId(req);
  const { id } = idSchema.parse(req.params);
  send(req, res, { request: await openSupportRequest(id, admin, requestId(req)) });
});

export const answerSupportRequestHandler = asyncHandler(async (req: Request, res: Response) => {
  const admin = adminId(req);
  const { id } = idSchema.parse(req.params);
  const message = messageSchema.parse(req.body);
  send(req, res, { request: await answerSupportRequest(id, message, admin, requestId(req)) });
});

export const setSupportRequestDoneHandler = asyncHandler(async (req: Request, res: Response) => {
  const admin = adminId(req);
  const { id } = idSchema.parse(req.params);
  const { done } = doneSchema.parse(req.body);
  send(req, res, { request: await setSupportRequestDone(id, done, admin, requestId(req)) });
});

export const setSupportRequestBugHandler = asyncHandler(async (req: Request, res: Response) => {
  const admin = adminId(req);
  const { id } = idSchema.parse(req.params);
  const bug = bugSchema.parse(req.body);
  send(req, res, { request: await setSupportRequestBug(id, bug, admin, requestId(req)) });
});

export const setSupportBugFixedHandler = asyncHandler(async (req: Request, res: Response) => {
  const admin = adminId(req);
  const { id } = idSchema.parse(req.params);
  const { fixed } = fixedSchema.parse(req.body);
  send(req, res, await setSupportBugFixed(id, fixed, admin, requestId(req)));
});
