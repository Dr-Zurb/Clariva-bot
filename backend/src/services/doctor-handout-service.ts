/**
 * Handout library: one guide at a time (migration 302). Folders, moving and the
 * trash are in doctor-handout-folder-service.ts.
 *
 * Replacing a file adds a version and keeps the old one, so a past visit still
 * shows what the doctor gave that day. Nothing is ever deleted.
 *
 * Library files go to many patients. Never log titles, links or file paths.
 */

import { randomUUID } from 'crypto';
import type { DoctorHandout, HandoutSourceInput } from '../types/handout';
import { logDataAccess, logDataModification } from '../utils/audit-logger';
import { handleSupabaseError } from '../utils/db-helpers';
import { ConflictError, InternalError, NotFoundError, ValidationError } from '../utils/errors';
import {
  handoutLinkHost,
  isVideoLink,
  normalizeHandoutLink,
  youtubeVideoId,
} from '../utils/handout-link';
import { handoutAdmin, handoutBucket, signHandoutFile } from './handout-storage';
import { signHandoutVideo, startPhoneCopy } from './handout-video-service';

const MB = 1024 * 1024;
export const HANDOUT_MAX_BYTES = 10 * MB;
/** The Supabase project's own file size limit must be at least this, or it refuses the upload. */
export const HANDOUT_VIDEO_MAX_BYTES = 50 * MB;
export const HANDOUT_LIBRARY_MAX = 2000;

export const HANDOUT_RESOURCE = 'doctor_handout';

const EXTENSION: Readonly<Record<string, string>> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

export const HANDOUT_FILE_TYPES = Object.keys(EXTENSION) as [string, ...string[]];
const isVideoType = (fileType: string | null): boolean => fileType?.startsWith('video/') === true;

/** The key is named because a second table also joins guides to versions. */
export const HANDOUT_COLUMNS =
  'id, title, folder_id, use_count, last_used_at, removed_at, withdrawn_at, ' +
  'doctor_handout_versions!doctor_handout_versions_handout_id_fkey' +
  '(id, version, source, file_path, file_type, link_url, created_at)';

export interface HandoutVersionRow {
  id: string;
  version: number;
  source: 'file' | 'link';
  file_path: string | null;
  file_type: string | null;
  link_url: string | null;
  created_at: string;
}

export interface HandoutRow {
  id: string;
  title: string;
  folder_id: string | null;
  use_count: number;
  last_used_at: string | null;
  removed_at: string | null;
  withdrawn_at: string | null;
  doctor_handout_versions: HandoutVersionRow[];
}

/** The newest version is the one in use. Every guide has at least one. */
export function currentVersion(
  row: Pick<HandoutRow, 'doctor_handout_versions'>
): HandoutVersionRow {
  const [first, ...rest] = row.doctor_handout_versions;
  if (!first) throw new InternalError('Handout has no file or link');
  return rest.reduce((newest, v) => (v.version > newest.version ? v : newest), first);
}

/** What kind of guide it is, and for a link the site it is on. */
export function versionMedia(
  version: HandoutVersionRow
): Pick<DoctorHandout, 'kind' | 'linkHost' | 'youtubeId'> {
  const { link_url: link, file_type: fileType } = version;
  if (link) {
    return {
      kind: isVideoLink(link) ? 'video' : 'link',
      linkHost: handoutLinkHost(link),
      youtubeId: youtubeVideoId(link),
    };
  }
  const kind = fileType === 'application/pdf' ? 'pdf' : isVideoType(fileType) ? 'video' : 'image';
  return { kind, linkHost: null, youtubeId: null };
}

/** A fresh link to the file, or the pasted link itself. */
export async function openVersionUrl(version: HandoutVersionRow): Promise<string> {
  if (version.link_url) return version.link_url;
  const sign = isVideoType(version.file_type) ? signHandoutVideo : signHandoutFile;
  const url = await sign(version.file_path ?? '');
  if (!url) throw new InternalError('Could not open the handout');
  return url;
}

export function toHandout(row: HandoutRow): DoctorHandout {
  const version = currentVersion(row);
  return {
    id: row.id,
    title: row.title,
    folderId: row.folder_id,
    ...versionMedia(version),
    version: version.version,
    versionAddedAt: version.created_at,
    useCount: row.use_count,
    lastUsedAt: row.last_used_at,
    removedAt: row.removed_at,
    hiddenFromPatients: row.withdrawn_at !== null,
  };
}

export async function loadOwnedHandout(
  handoutId: string,
  doctorId: string,
  correlationId: string
): Promise<HandoutRow> {
  const { data, error } = await handoutAdmin()
    .from('doctor_handouts')
    .select(HANDOUT_COLUMNS)
    .eq('id', handoutId)
    .eq('doctor_id', doctorId)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Handout not found');
  return data as unknown as HandoutRow;
}

/** The file must be the doctor's own upload, finished, and within the limits. */
async function assertUploadedFile(
  filePath: string,
  fileType: string,
  doctorId: string
): Promise<void> {
  const extension = EXTENSION[fileType];
  const name = filePath.slice(doctorId.length + 1);
  const owned =
    extension !== undefined &&
    filePath.startsWith(`${doctorId}/`) &&
    new RegExp(`^[0-9a-f-]{36}\\.${extension}$`).test(name);
  if (!owned) throw new ValidationError('This file cannot be used');

  const bucket = handoutBucket();
  const { data, error } = await bucket.list(doctorId, { limit: 10, search: name });
  if (error) throw new InternalError('Could not check the file');
  const found = data?.find((item) => item.name === name);
  if (!found) throw new ValidationError('The file was not uploaded');
  const size: unknown = found.metadata?.size;
  const max = isVideoType(fileType) ? HANDOUT_VIDEO_MAX_BYTES : HANDOUT_MAX_BYTES;
  if (typeof size === 'number' && size > max) {
    await bucket.remove([filePath]);
    throw new ValidationError(`File is over ${max / MB} MB`);
  }
}

async function versionColumns(
  source: HandoutSourceInput,
  doctorId: string
): Promise<Pick<HandoutVersionRow, 'source' | 'file_path' | 'file_type' | 'link_url'>> {
  if (source.type === 'link') {
    const link = normalizeHandoutLink(source.url);
    if (!link) throw new ValidationError('Use a full website link that starts with https://');
    return { source: 'link', file_path: null, file_type: null, link_url: link };
  }
  await assertUploadedFile(source.filePath, source.fileType, doctorId);
  if (isVideoType(source.fileType)) void startPhoneCopy(source.filePath);
  return {
    source: 'file',
    file_path: source.filePath,
    file_type: source.fileType,
    link_url: null,
  };
}

export async function createHandoutUploadUrl(
  doctorId: string,
  fileType: string
): Promise<{ path: string; token: string }> {
  const extension = EXTENSION[fileType];
  if (!extension) throw new ValidationError('Use a PDF, a photo, or an MP4 or MOV video');
  const { data, error } = await handoutBucket().createSignedUploadUrl(
    `${doctorId}/${randomUUID()}.${extension}`,
    { upsert: false }
  );
  if (error || !data?.path || !data.token) throw new InternalError('Could not start the upload');
  return { path: data.path, token: data.token };
}

export async function createDoctorHandout(
  doctorId: string,
  input: { title: string; folderId: string | null; source: HandoutSourceInput },
  correlationId: string
): Promise<DoctorHandout> {
  const admin = handoutAdmin();
  const { count, error: countError } = await admin
    .from('doctor_handouts')
    .select('id', { count: 'exact', head: true })
    .eq('doctor_id', doctorId)
    .is('removed_at', null);
  if (countError) handleSupabaseError(countError, correlationId);
  if ((count ?? 0) >= HANDOUT_LIBRARY_MAX) {
    throw new ConflictError(`The library holds up to ${HANDOUT_LIBRARY_MAX} handouts`);
  }

  const columns = await versionColumns(input.source, doctorId);
  const { data, error } = await admin
    .from('doctor_handouts')
    .insert({ doctor_id: doctorId, title: input.title, folder_id: input.folderId })
    .select('id')
    .single();
  if (error) handleSupabaseError(error, correlationId);
  const id = (data as { id: string }).id;

  const { error: versionError } = await admin
    .from('doctor_handout_versions')
    .insert({ handout_id: id, doctor_id: doctorId, version: 1, ...columns });
  if (versionError) {
    await admin.from('doctor_handouts').delete().eq('id', id).eq('doctor_id', doctorId);
    handleSupabaseError(versionError, correlationId);
  }

  await logDataModification(correlationId, doctorId, 'create', HANDOUT_RESOURCE, id);
  return toHandout(await loadOwnedHandout(id, doctorId, correlationId));
}

/** The title is printed on the prescription and shown to patients. */
export async function renameDoctorHandout(
  handoutId: string,
  doctorId: string,
  title: string,
  correlationId: string
): Promise<DoctorHandout> {
  const { data, error } = await handoutAdmin()
    .from('doctor_handouts')
    .update({ title })
    .eq('id', handoutId)
    .eq('doctor_id', doctorId)
    .select(HANDOUT_COLUMNS)
    .maybeSingle();
  if (error) handleSupabaseError(error, correlationId);
  if (!data) throw new NotFoundError('Handout not found');
  await logDataModification(correlationId, doctorId, 'update', HANDOUT_RESOURCE, handoutId, [
    'title',
  ]);
  return toHandout(data as unknown as HandoutRow);
}

/** A new version of the same guide. Every printed QR opens it from now on. */
export async function replaceDoctorHandout(
  handoutId: string,
  doctorId: string,
  source: HandoutSourceInput,
  correlationId: string
): Promise<DoctorHandout> {
  const row = await loadOwnedHandout(handoutId, doctorId, correlationId);
  if (row.removed_at) throw new ConflictError('Put this handout back before replacing it');
  const columns = await versionColumns(source, doctorId);
  // Two replaces at once ask for the same number, and the table refuses the second.
  const { error } = await handoutAdmin()
    .from('doctor_handout_versions')
    .insert({
      handout_id: handoutId,
      doctor_id: doctorId,
      version: currentVersion(row).version + 1,
      ...columns,
    });
  if (error) handleSupabaseError(error, correlationId);
  await logDataModification(correlationId, doctorId, 'update', HANDOUT_RESOURCE, handoutId, [
    'version',
  ]);
  return toHandout(await loadOwnedHandout(handoutId, doctorId, correlationId));
}

/** The doctor opens the current file or link from the library. */
export async function openDoctorHandout(
  handoutId: string,
  doctorId: string,
  correlationId: string
): Promise<{ url: string }> {
  const row = await loadOwnedHandout(handoutId, doctorId, correlationId);
  const url = await openVersionUrl(currentVersion(row));
  await logDataAccess(correlationId, doctorId, HANDOUT_RESOURCE, handoutId);
  return { url };
}
