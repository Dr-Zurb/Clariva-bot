/**
 * Handout library controller. The doctor's own guides, in folders.
 *
 * GET   /api/v1/doctors/me/handouts
 * POST  /api/v1/doctors/me/handouts/upload-url
 * POST  /api/v1/doctors/me/handouts/link-info
 * POST  /api/v1/doctors/me/handouts
 * PATCH /api/v1/doctors/me/handouts/:id
 * POST  /api/v1/doctors/me/handouts/:id/replace
 * GET   /api/v1/doctors/me/handouts/:id/open-url
 * POST  /api/v1/doctors/me/handouts/folders
 * PATCH /api/v1/doctors/me/handouts/folders/:id
 * POST  /api/v1/doctors/me/handouts/move
 * POST  /api/v1/doctors/me/handouts/remove
 * POST  /api/v1/doctors/me/handouts/restore
 */

import { Request, Response } from 'express';
import { z } from 'zod';
import {
  addHandoutToFolder,
  createHandoutFolder,
  getHandoutLibrary,
  HANDOUT_NAME_MAX,
  moveHandouts,
  removeHandouts,
  renameHandoutFolder,
  restoreHandouts,
} from '../services/doctor-handout-folder-service';
import {
  createHandoutUploadUrl,
  HANDOUT_FILE_TYPES,
  HANDOUT_LIBRARY_MAX,
  openDoctorHandout,
  renameDoctorHandout,
  replaceDoctorHandout,
} from '../services/doctor-handout-service';
import { getHandoutLinkInfo } from '../services/handout-link-info-service';
import { asyncHandler } from '../utils/async-handler';
import { UnauthorizedError } from '../utils/errors';
import { successResponse } from '../utils/response';

const fileTypeSchema = z.enum(HANDOUT_FILE_TYPES);

const linkSchema = z.string().trim().min(1).max(2000);

const sourceSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('file'),
    filePath: z.string().min(1).max(200),
    fileType: fileTypeSchema,
  }),
  z.object({ type: z.literal('link'), url: linkSchema }),
]);

const titleSchema = z.string().trim().min(1, 'Give the handout a name').max(HANDOUT_NAME_MAX);
const folderNameSchema = z.string().trim().min(1, 'Give the folder a name').max(HANDOUT_NAME_MAX);
/** Null is the top level. */
const folderIdSchema = z.string().uuid().nullable();
const idsSchema = z.array(z.string().uuid()).max(HANDOUT_LIBRARY_MAX).default([]);

const uploadUrlSchema = z.object({ fileType: fileTypeSchema });
const linkInfoSchema = z.object({ url: linkSchema });
const createSchema = z.object({
  title: titleSchema,
  folderId: folderIdSchema,
  source: sourceSchema,
});
const renameSchema = z.object({ title: titleSchema });
const replaceSchema = z.object({ source: sourceSchema });
const createFolderSchema = z.object({ name: folderNameSchema, parentId: folderIdSchema });
const renameFolderSchema = z.object({ name: folderNameSchema });

const chosenSchema = z.object({ handoutIds: idsSchema, folderIds: idsSchema });
const hasChosen = (chosen: { handoutIds: string[]; folderIds: string[] }): boolean =>
  chosen.handoutIds.length + chosen.folderIds.length > 0;
const nothingChosen = { message: 'Choose a handout or a folder' };
const moveSchema = chosenSchema
  .extend({ toFolderId: folderIdSchema })
  .refine(hasChosen, nothingChosen);
const removeSchema = chosenSchema
  .extend({ hideFromPatients: z.boolean() })
  .refine(hasChosen, nothingChosen);
const restoreSchema = chosenSchema.refine(hasChosen, nothingChosen);
const paramsSchema = z.object({ id: z.string().uuid() });

function doctorId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) throw new UnauthorizedError('Authentication required');
  return userId;
}

function requestId(req: Request): string {
  return req.correlationId || 'unknown';
}

export const getHandoutLibraryHandler = asyncHandler(async (req: Request, res: Response) => {
  const library = await getHandoutLibrary(doctorId(req), requestId(req));
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse(library, req));
});

export const createHandoutUploadUrlHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { fileType } = uploadUrlSchema.parse(req.body);
  res.status(200).json(successResponse(await createHandoutUploadUrl(userId, fileType), req));
});

export const getHandoutLinkInfoHandler = asyncHandler(async (req: Request, res: Response) => {
  doctorId(req);
  const { url } = linkInfoSchema.parse(req.body);
  res.status(200).json(successResponse({ link: await getHandoutLinkInfo(url) }, req));
});

export const createHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const handout = await addHandoutToFolder(userId, createSchema.parse(req.body), requestId(req));
  res.status(201).json(successResponse({ handout }, req));
});

export const renameHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  const { title } = renameSchema.parse(req.body);
  const handout = await renameDoctorHandout(id, userId, title, requestId(req));
  res.status(200).json(successResponse({ handout }, req));
});

export const replaceHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  const { source } = replaceSchema.parse(req.body);
  const handout = await replaceDoctorHandout(id, userId, source, requestId(req));
  res.status(200).json(successResponse({ handout }, req));
});

export const openHandoutHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  const result = await openDoctorHandout(id, userId, requestId(req));
  res.set('Cache-Control', 'private, no-store');
  res.status(200).json(successResponse(result, req));
});

export const createHandoutFolderHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const input = createFolderSchema.parse(req.body);
  const folder = await createHandoutFolder(userId, input, requestId(req));
  res.status(201).json(successResponse({ folder }, req));
});

export const renameHandoutFolderHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { id } = paramsSchema.parse(req.params);
  const { name } = renameFolderSchema.parse(req.body);
  await renameHandoutFolder(id, userId, name, requestId(req));
  res.status(200).json(successResponse({ renamed: true }, req));
});

export const moveHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { toFolderId, ...chosen } = moveSchema.parse(req.body);
  await moveHandouts(userId, chosen, toFolderId, requestId(req));
  res.status(200).json(successResponse({ moved: true }, req));
});

export const removeHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  const { hideFromPatients, ...chosen } = removeSchema.parse(req.body);
  await removeHandouts(userId, chosen, hideFromPatients, requestId(req));
  res.status(200).json(successResponse({ removed: true }, req));
});

export const restoreHandoutsHandler = asyncHandler(async (req: Request, res: Response) => {
  const userId = doctorId(req);
  await restoreHandouts(userId, restoreSchema.parse(req.body), requestId(req));
  res.status(200).json(successResponse({ restored: true }, req));
});
